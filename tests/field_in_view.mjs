// Drives the real app in headless Chrome over the DevTools protocol and checks that a focused text field
// is not left under the sticky header. On Android the keyboard shrinks the page and scrolls the field
// only to the top edge, where the header covers it. When a field gets focus, or the page resizes, a
// field covered by the shown header moves to just below it. A visible field, or one under a tucked
// header, stays where it is.
// Run: node tests/field_in_view.mjs   Skips (exit 0) when no Chrome or Chromium is found; CHROME_BIN overrides.
import {spawn} from "node:child_process"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import {fileURLToPath} from "node:url"

const APP=fileURLToPath(new URL("../app/",import.meta.url))
const sleep=ms=>new Promise(r=>setTimeout(r,ms))

function findChrome(){
  if(process.env.CHROME_BIN)return process.env.CHROME_BIN
  const names=process.platform==="win32"?["chrome.exe","msedge.exe"]:["google-chrome","google-chrome-stable","chromium","chromium-browser","chrome"]
  for(const dir of (process.env.PATH||"").split(path.delimiter).filter(Boolean))
    for(const name of names){const file=path.join(dir,name);if(fs.existsSync(file))return file}
  const known=["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome","/Applications/Chromium.app/Contents/MacOS/Chromium",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe","C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"]
  return known.find(f=>fs.existsSync(f))
}
const chromeBin=findChrome()
if(!chromeBin){console.log("SKIP field in view checks: no Chrome or Chromium found (set CHROME_BIN to use one)");process.exit(0)}
if(typeof WebSocket!=="function"){console.log(`SKIP field in view checks: Node ${process.version} has no built-in WebSocket (needs Node 22+)`);process.exit(0)}

// ----- Static server for app/ on a free port -----
const types={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".json":"application/json",
  ".svg":"image/svg+xml",".png":"image/png",".wasm":"application/wasm",".webmanifest":"application/manifest+json",".gz":"application/gzip"}
const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,"http://x").pathname)
  const file=path.join(APP,name.endsWith("/")?name+"index.html":name)
  if(!file.startsWith(APP)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return}
  res.writeHead(200,{"Content-Type":types[path.extname(file)]||"application/octet-stream"})
  fs.createReadStream(file).pipe(res)
})
await new Promise(r=>server.listen(0,"127.0.0.1",r))
const origin=`http://127.0.0.1:${server.address().port}`

// ----- Chrome with a temporary profile; the DevTools port is free, read from its stderr -----
const profile=fs.mkdtempSync(path.join(os.tmpdir(),"lexicache-chrome-"))
const flags=["--headless=new","--remote-debugging-port=0",`--user-data-dir=${profile}`,"--no-first-run","--no-default-browser-check",
  "--disable-extensions","--disable-background-networking","--disable-component-update","--mute-audio"]
if(process.getuid?.()===0||process.env.CI)flags.push("--no-sandbox")
const chrome=spawn(chromeBin,[...flags,"about:blank"],{stdio:["ignore","ignore","pipe"]})
const chromeExit=new Promise(r=>{chrome.once("exit",r);chrome.once("error",r)})
let ws, fails=0, cleaned=false
async function cleanup(){
  if(cleaned)return
  cleaned=true
  const exited=ms=>Promise.race([chromeExit.then(()=>true),sleep(ms).then(()=>false)])
  if(chrome.exitCode===null&&chrome.signalCode===null){
    try{if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify({id:++n,method:"Browser.close"}))}catch{}
    if(!await exited(5000)){chrome.kill("SIGTERM");if(!await exited(5000)){chrome.kill("SIGKILL");await chromeExit}}
  }
  try{ws?.close()}catch{}
  server.closeAllConnections?.()
  await new Promise(r=>server.close(r))
  // Chrome's helper processes may still write to the profile for a moment after the browser exits.
  for(let i=0;i<10&&fs.existsSync(profile);i++){
    if(i)await sleep(300)
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100})
    await sleep(200)
  }
  if(fs.existsSync(profile))console.error("Could not remove the temporary Chrome profile "+profile)
}
const fail=async message=>{console.error("FAIL",message);await cleanup();process.exit(1)}
process.once("SIGINT",()=>fail("interrupted"))
setTimeout(()=>fail("timed out after 120 s"),120_000).unref()

try{
  const browserURL=await new Promise((resolve,reject)=>{
    let text=""
    chrome.stderr.on("data",d=>{text+=d;const m=text.match(/DevTools listening on (ws:\/\/\S+)/);if(m)resolve(m[1])})
    chromeExit.then(code=>reject(Error(`${chromeBin} exited (${code}) before DevTools started:\n${text}`)))
    setTimeout(()=>reject(Error(`Chrome did not start DevTools in 20 s:\n${text}`)),20_000)
  })
  ws=new WebSocket(browserURL)
  await new Promise((r,j)=>{ws.onopen=r;ws.onerror=()=>j(Error("cannot connect to "+browserURL))})
}catch(error){await fail(error.message)}

// ----- DevTools protocol: one socket, one flat session per page -----
let n=0
const waiting=new Map(), errorsBySession=new Map()
ws.onmessage=e=>{
  const m=JSON.parse(e.data)
  if(m.id&&waiting.has(m.id)){waiting.get(m.id)(m);waiting.delete(m.id)}
  if(m.method==="Runtime.exceptionThrown"){const d=m.params.exceptionDetails;errorsBySession.get(m.sessionId)?.push(d.exception?.description||d.text)}
}
const send=(method,params={},sessionId)=>new Promise((resolve,reject)=>{
  const id=++n
  waiting.set(id,m=>m.error?reject(Error(`${method}: ${m.error.message}`)):resolve(m.result))
  ws.send(JSON.stringify({id,method,params,...sessionId?{sessionId}:{}}))
})


// Opens the app on the Dictionary page with a long entry, in a fresh browser context sized like a phone.
// Headless Chrome fires focus events only with focus emulation on.
async function openApp(storage){
  const {browserContextId}=await send("Target.createBrowserContext")
  const {targetId}=await send("Target.createTarget",{url:"about:blank",browserContextId})
  const {sessionId}=await send("Target.attachToTarget",{targetId,flatten:true})
  const errors=[]
  errorsBySession.set(sessionId,errors)
  const ev=async expr=>{
    const r=await send("Runtime.evaluate",{expression:expr,awaitPromise:true,returnByValue:true},sessionId)
    if(r.exceptionDetails)throw Error(expr+"\n"+(r.exceptionDetails.exception?.description||r.exceptionDetails.text))
    return r.result.value
  }
  await send("Runtime.enable",{},sessionId)
  await send("Page.enable",{},sessionId)
  await send("Emulation.setDeviceMetricsOverride",{width:420,height:700,deviceScaleFactor:1,mobile:true},sessionId)
  await send("Emulation.setFocusEmulationEnabled",{enabled:true},sessionId)
  await send("Page.addScriptToEvaluateOnNewDocument",{source:`Object.assign(localStorage,${JSON.stringify(storage)});`},sessionId)
  await send("Page.navigate",{url:origin+"/index.html"},sessionId)
  for(let i=0;;i++){
    if(await ev(`document.readyState==="complete"&&typeof resourcesReady!=="undefined"&&resourcesReady`).catch(()=>false))break
    if(i>150)throw Error("the app did not load")
    await sleep(100)
  }
  await sleep(300)
  await ev(`{const i=document.querySelector("form input");i.value="comer";i.dispatchEvent(new Event("input",{bubbles:true}))};1`)
  await sleep(1000)
  const field=`document.querySelector("form input")`, header=`document.querySelector("header")`
  return {ev,errors,
    resize:height=>send("Emulation.setDeviceMetricsOverride",{width:420,height,deviceScaleFactor:1,mobile:true},sessionId),
    // Scrolls so the field's top is `top` px from the top of the window, then lets the scroll and the
    // header's slide settle. `shown` puts the header back, as a scroll up does.
    place:async(top,shown)=>{
      await ev(`document.activeElement?.blur();scrollTo(0,scrollY+${field}.getBoundingClientRect().top-${top});1`)
      await sleep(500)
      if(shown)await ev(`${header}.classList.remove("tucked");1`)
      await sleep(300)
    },
    // preventScroll: only the app may move the page, not the browser's own focus scrolling.
    focus:()=>ev(`${field}.focus({preventScroll:true});1`),
    // The header's height, not its position: it slides in with a transform transition.
    state:()=>ev(`({field:${field}.getBoundingClientRect().top,header:${header}.offsetHeight,
      tucked:${header}.classList.contains("tucked"),y:scrollY,focused:document.activeElement===${field}})`),
  }
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function check(name,got,want){
  const ok=same(got,want)
  if(!ok)fails++
  console.log(ok?"PASS":"FAIL",name,ok?"":`got ${JSON.stringify(got)} want ${JSON.stringify(want)}`)
}
const round=s=>({...s,field:Math.round(s.field)})
// "Just below the header": at or below its bottom edge, and not more than a field's height further down.
const justBelow=s=>s.field>=s.header&&s.field<s.header+48

try{
  const a=await openApp({source:"es",target:"en"})

  // ===== Focus on a field covered by the header =====
  console.log("Focus under the header")
  await a.place(20,true)
  const before=await a.state()
  check("set-up: field under the shown header",[before.tucked,before.field<before.header],[false,true])
  await a.focus()
  await sleep(700)
  const after=await a.state()
  console.log("  before",round(before),"after",round(after))
  check("field focused",after.focused,true)
  check("field moved to just below the header",justBelow(after),true)

  // ===== Focus on a field that is already visible =====
  console.log("Focus on a visible field")
  await a.place(before.header+20,true)
  const visible=await a.state()
  check("set-up: field below the shown header, page scrolled",[visible.tucked,visible.field>=visible.header,visible.y>0],[false,true,true])
  await a.focus()
  await sleep(700)
  const still=await a.state()
  check("visible field not moved",[Math.round(still.y),Math.round(still.field)],[Math.round(visible.y),Math.round(visible.field)])

  // ===== Focus with the header tucked away =====
  console.log("Focus with the header tucked")
  await a.place(20,false)
  const tucked=await a.state()
  check("set-up: header tucked, field near the top",[tucked.tucked,Math.round(tucked.field)],[true,20])
  await a.focus()
  await sleep(700)
  const tuckedAfter=await a.state()
  check("field under a tucked header not moved",[Math.round(tuckedAfter.y),Math.round(tuckedAfter.field)],[Math.round(tucked.y),20])

  // ===== Android scrolls the field into place late, after the keyboard has opened =====
  // As on the phone: the page is at the top, the search box right under the header. The field is
  // focused; 0.6 s later the page scrolls a little, less than the header's height, so the header stays
  // shown and covers the field. No focus or resize event follows.
  console.log("Late scroll after focus")
  await a.ev(`document.activeElement?.blur();scrollTo(0,0);1`)
  await sleep(500)
  await a.focus()
  await sleep(600)
  const atTop=await a.state()
  // Measured in the same moment as the scroll, before the app can react to it.
  const pushed=await a.ev(`(()=>{const h=document.querySelector("header"),f=document.querySelector("form input");scrollTo(0,Math.min(f.getBoundingClientRect().top-20,h.offsetHeight-1))
    return {field:f.getBoundingClientRect().top,header:h.offsetHeight,tucked:h.classList.contains("tucked")}})()`)
  check("set-up: a small late scroll leaves the field under the shown header",[atTop.y,pushed.tucked,pushed.field<pushed.header],[0,false,true])
  await sleep(1800)
  const late=await a.state()
  console.log("  after",round(late))
  check("field moved below the header after a late scroll",[late.focused,justBelow(late)],[true,true])
  check("scroll padding keeps browser scrolling below the header",await a.ev(`parseInt(document.documentElement.style.scrollPaddingTop)>=document.querySelector("header").offsetHeight`),true)

  // ===== The keyboard opens after focus: the page resizes =====
  // The field is focused while visible, then, after the app has stopped watching, ends up under the
  // header, then the window shrinks.
  console.log("Resize")
  await a.place(before.header+20,true)
  await a.focus()
  await sleep(2300)
  await a.ev(`scrollTo(0,scrollY+document.querySelector("form input").getBoundingClientRect().top-20);1`)
  await sleep(500)
  await a.ev(`document.querySelector("header").classList.remove("tucked");1`)
  await sleep(300)
  const covered=await a.state()
  check("set-up: focused field under the shown header",[covered.focused,covered.tucked,covered.field<covered.header],[true,false,true])
  await a.resize(400)
  await sleep(700)
  const resized=await a.state()
  console.log("  before",round(covered),"after",round(resized))
  check("field moved to just below the header after the resize",justBelow(resized),true)
  check("field still focused",resized.focused,true)

  // ===== The page resizes while the header is still sliding back in =====
  // A header that is sliding in counts as shown, so the field must end up below its full height.
  console.log("Resize while the header slides in")
  await a.resize(700)
  await a.place(20,false)
  await a.focus()
  await sleep(700)
  const hidden=await a.state()
  check("set-up: focused field near the top, header tucked",[hidden.focused,hidden.tucked,Math.round(hidden.field)],[true,true,20])
  await a.ev(`document.querySelector("header").classList.remove("tucked");1`)
  await a.resize(400)
  await sleep(700)
  const sliding=await a.state()
  console.log("  after",round(sliding))
  check("field moved to just below the whole header",justBelow(sliding),true)

  check("no page errors",a.errors,[])
}catch(error){fails++;console.error("FAIL",error.stack||error.message)}

await cleanup()
console.log(fails?`${fails} field in view check(s) failed`:"Field in view checks passed")
process.exit(fails?1:0)
