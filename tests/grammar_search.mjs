// Drives the real app in headless Chrome over the DevTools protocol and checks the keyword search on the
// Grammar page: matching every word in any lesson field, ignoring case and accents, the status line, title
// matches first, the level tag, opening the step-by-step detail, highlighting, single sources, escaping,
// and keeping the query and focus across typing, redraws and language changes.
// A small test pack with made-up "qzv…" words is added at run time, so the checks do not depend on
// the wording of the built-in lessons.
// Run: node tests/grammar_search.mjs   Skips (exit 0) when no Chrome or Chromium is found; CHROME_BIN overrides.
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
if(!chromeBin){console.log("SKIP grammar search checks: no Chrome or Chromium found (set CHROME_BIN to use one)");process.exit(0)}
if(typeof WebSocket!=="function"){console.log(`SKIP grammar search checks: Node ${process.version} has no built-in WebSocket (needs Node 22+)`);process.exit(0)}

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

// A Spanish lesson pack. Expected results below come from the feature's contract, not from the code:
// a lesson matches when every search word is in its title, summary, example, translation or detail.
const PACK={version:1,kind:"grammar",lang:"es",id:"zz-search-test",title:"Search test pack",source:"Search test",license:"CC0",lessons:[
  {level:"B2",title:"Plain lesson",summary:"The qzvword sits in the summary.",example:"Uno",translation:"One",detail:"Nothing special here."},
  {level:"C1",title:"Qzvword in the title",summary:"A higher level, but the title matches.",example:"Dos",translation:"Two",detail:"Nothing special here."},
  {level:"A1",title:"Early lesson",summary:"Nothing in the summary.",example:"Tres qzvword",translation:"Three",detail:"Nothing special here."},
  {level:"A2",title:"Hidden detail",summary:"Nothing in the summary.",example:"Cuatro",translation:"Four",detail:"Only the qzvdeep word lives in the steps."},
  {level:"B1",title:"Accents",summary:"Ella qzvestá en casa.",example:"Cinco",translation:"Five",detail:"Nothing special here."},
  {level:"C2",title:"Markup",summary:"Write qzvtag <i>literal</i> as text.",example:"Seis",translation:"Six",detail:"Nothing special here."},
  // The structured format: sections with a table, a list and examples with **bold**.
  {level:"B1",title:"Structured",category:"Pronouns",summary:"Sections test.",sections:[
    {heading:"A table",table:{head:["","Form"],rows:[["one","qzvcell"]]}},
    {heading:"A list",text:"Intro line.\n• first qzvlist\n• second"},
    {heading:"Examples",examples:[["Ich mach**e** qzvbold.","I do."]]}]},
]}

// Opens the app in a fresh browser context on the Spanish grammar page, with the test pack added.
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
  await send("Page.addScriptToEvaluateOnNewDocument",{source:`Object.assign(localStorage,${JSON.stringify(storage)});`},sessionId)
  await send("Page.navigate",{url:origin+"/index.html"},sessionId)
  // Ready when the built-in packs are loaded; the short wait lets the first redraws settle.
  for(let i=0;;i++){
    if(await ev(`document.readyState==="complete"&&typeof resourcesReady!=="undefined"&&resourcesReady`).catch(()=>false))break
    if(i>150)throw Error("the app did not load")
    await sleep(100)
  }
  await sleep(300)
  await ev(`grammarPacks.push(${JSON.stringify(PACK)});page="Grammar";render();1`)
  const app={ev,errors,
    type:t=>ev(`{const b=document.querySelector("#grammar-search");b.focus();b.value=${JSON.stringify(t)};b.dispatchEvent(new Event("input",{bubbles:true}))};1`),
    key:k=>ev(`{const b=document.querySelector("#grammar-search");b.focus();b.dispatchEvent(new KeyboardEvent("keydown",{key:${JSON.stringify(k)},bubbles:true,cancelable:true}))};1`),
    source:k=>ev(`{const s=document.querySelector("#grammar-source");s.value=${JSON.stringify(k)};s.dispatchEvent(new Event("change",{bubbles:true}))};1`),
    value:()=>ev(`document.querySelector("#grammar-search").value`),
    status:()=>ev(`document.querySelector("#grammar-results [role=status]")?.textContent??null`),
    titles:()=>ev(`[...document.querySelectorAll("#grammar-results .lesson .lesson-title")].map(h=>h.textContent)`),
    tags:()=>ev(`[...document.querySelectorAll("#grammar-results .lesson")].map(s=>s.querySelector(".lesson-level")?.textContent??null)`),
    marks:()=>ev(`[...document.querySelectorAll("#grammar-results mark")].map(m=>m.textContent)`),
    // For each shown lesson: its title and whether the topic is open.
    opened:()=>ev(`Object.fromEntries([...document.querySelectorAll("#grammar-results .lesson")].map(s=>[s.querySelector(".lesson-title").textContent,s.open]))`),
    levelButtons:()=>ev(`document.querySelectorAll("#grammar-results [data-level]").length`),
  }
  return app
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function check(name,got,want){
  const ok=same(got,want)
  if(!ok)fails++
  console.log(ok?"PASS":"FAIL",name,ok?"":`got ${JSON.stringify(got)} want ${JSON.stringify(want)}`)
}

try{
  const a=await openApp({grammarLang:"es",grammarLevel:"C1"})

  // ===== No query: the level view =====
  console.log("Level view")
  check("search box shown",await a.ev(`!!document.querySelector("#grammar-search")`),true)
  check("All plus six level buttons",await a.levelButtons(),7)
  check("C1 lesson of the pack listed",(await a.titles()).includes("Qzvword in the title"),true)
  check("other levels not listed",(await a.titles()).includes("Plain lesson"),false)
  check("no status line",await a.status(),null)
  check("level tag on every topic",(await a.tags()).every(t=>t==="C1"),true)
  check("topics closed",Object.values(await a.opened()).every(o=>!o),true)
  check("no marks",await a.marks(),[])

  // ===== Searching all sources =====
  console.log("Search")
  await a.type("qzvword")
  check("focus kept while typing",await a.ev(`document.activeElement.id`),"grammar-search")
  check("level buttons hidden",await a.levelButtons(),0)
  check("title match first, then by level",await a.titles(),["Qzvword in the title","Early lesson","Plain lesson"])
  check("level tag on each result",await a.tags(),["C1","A1","B2"])
  check("plural status",await a.status(),"3 lessons mention “qzvword”.")
  check("matched word marked",(await a.marks()).every(m=>m.toLowerCase()==="qzvword")&&(await a.marks()).length>=3,true)
  check("topic opens when the match is inside it, not for a title match",await a.opened(),{"Qzvword in the title":false,"Early lesson":true,"Plain lesson":true})

  await a.type("QZVWORD")
  check("case ignored",await a.titles(),["Qzvword in the title","Early lesson","Plain lesson"])

  await a.type("qzvword plain")
  check("every word must match",await a.titles(),["Plain lesson"])
  await a.type("plain plain qzvword")
  check("repeated words count once",await a.titles(),["Plain lesson"])

  await a.type("  qzvdeep  ")
  check("singular status, query trimmed",await a.status(),"1 lesson mentions “qzvdeep”.")
  check("detail-only match found",await a.titles(),["Hidden detail"])
  check("detail opened for a detail-only match",await a.opened(),{"Hidden detail":true})
  check("mark inside the detail",await a.ev(`[...document.querySelectorAll("#grammar-results .lesson-section mark")].map(m=>m.textContent)`),["qzvdeep"])

  await a.type("qzvcell")
  check("a table cell matches",await a.titles(),["Structured"])
  check("mark inside the table",await a.ev(`[...document.querySelectorAll("#grammar-results .grammar-table td mark")].map(m=>m.textContent)`),["qzvcell"])
  await a.type("qzvlist")
  check("list items rendered and marked",await a.ev(`[...document.querySelectorAll("#grammar-results .lesson-section li")].map(li=>li.innerHTML)`),["first <mark>qzvlist</mark>","second"])
  await a.type("mache qzvbold")
  check("a word with a bold ending is found",await a.titles(),["Structured"])
  check("bold kept and the whole word marked",await a.ev(`document.querySelector("#grammar-results .example").innerHTML.includes("<mark>mach</mark><strong><mark>e</mark></strong>")`),true)

  await a.type("qzvesta")
  check("accents ignored",await a.titles(),["Accents"])
  check("accented text marked as written",await a.marks(),["qzvestá"])
  await a.type("qzvestá")
  check("accented query finds it too",await a.titles(),["Accents"])

  await a.type("qzvword qzvdeep")
  check("no match status, all sources",await a.status(),"No lessons mention “qzvword qzvdeep”.")
  check("no lessons shown",await a.titles(),[])

  // ===== HTML stays text =====
  console.log("Escaping")
  await a.type("qzvtag <i>")
  check("lesson text with a tag matches",await a.titles(),["Markup"])
  check("no <i> element from lesson text",await a.ev(`document.querySelectorAll("#grammar-results i").length`),0)
  check("tag text shown and marked",[await a.ev(`document.querySelector("#grammar-results .lesson p").textContent`),(await a.marks()).includes("<i>")],
    ["Write qzvtag <i>literal</i> as text.",true])

  const attack='<img src=x onerror="window.pwned=1"><b>bold</b>'
  await a.type(attack)
  await sleep(200)
  check("query shown as text in the status",await a.status(),`No lessons mention “${attack}”.`)
  check("no injected elements",await a.ev(`document.querySelectorAll("#grammar-results img, #grammar-results b").length`),0)
  check("no script ran",await a.ev(`window.pwned===undefined`),true)
  await a.ev(`render();1`)
  await sleep(200)
  check("query with quotes survives a redraw",await a.value(),attack)
  check("no element injected by the redraw",await a.ev(`document.querySelectorAll("article img, article b").length`),0)
  check("still no script ran",await a.ev(`window.pwned===undefined`),true)

  // ===== One source =====
  console.log("One source")
  await a.type("qzvword")
  await a.source(PACK.id)
  check("query kept on source change",await a.value(),"qzvword")
  check("pack results with one source",await a.titles(),["Qzvword in the title","Early lesson","Plain lesson"])
  await a.type("zzqxnothing")
  check("no match status suggests All sources",await a.status(),"No lessons mention “zzqxnothing” in this source. Try All sources.")
  await a.source("grammar-es-guide")
  await a.type("qzvword")
  check("guide source leaves out the pack",await a.titles(),[])
  check("guide no match status",await a.status(),"No lessons mention “qzvword” in this source. Try All sources.")
  await a.source("all")
  check("all sources again",(await a.titles()).length,3)

  // ===== Keys =====
  console.log("Keys")
  await a.key("Enter")
  check("Enter leaves the box",await a.ev(`document.activeElement?.id`)!=="grammar-search",true)
  check("Enter keeps the query",await a.value(),"qzvword")
  await a.key("Escape")
  check("Escape clears the box",await a.value(),"")
  check("Escape brings back the level view",await a.levelButtons(),7)
  check("no status after Escape",await a.status(),null)
  await a.type("   ")
  check("spaces only is no search",[await a.levelButtons(),await a.status()],[7,null])

  // ===== Language change =====
  console.log("Language change")
  await a.type("qzvword")
  await a.ev(`document.querySelector('aside [data-lang="de"]').click();1`)
  await sleep(100)
  check("query kept on language change",await a.value(),"qzvword")
  check("Spanish pack not in German results",await a.titles(),[])
  await a.ev(`document.querySelector('aside [data-lang="es"]').click();1`)
  await sleep(100)
  check("Spanish results back",(await a.titles()).length,3)

  check("no page errors",a.errors,[])
}catch(error){fails++;console.error("FAIL",error.stack||error.message)}

await cleanup()
console.log(fails?`${fails} grammar search check(s) failed`:"Grammar search checks passed")
process.exit(fails?1:0)
