// Drives the real app in headless Chrome over the DevTools protocol with a fake Android speech bridge
// (window.LexiCacheSpeech). Checks translator voice typing, the clear button, stop and restart, the
// 4 s stop fallback, dictionary voice search, and translating as you type.
// Run: node tests/voice_typing.mjs   Skips (exit 0) when no Chrome or Chromium is found; CHROME_BIN overrides.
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
if(!chromeBin){console.log("SKIP voice typing checks: no Chrome or Chromium found (set CHROME_BIN to use one)");process.exit(0)}
if(typeof WebSocket!=="function"){console.log(`SKIP voice typing checks: Node ${process.version} has no built-in WebSocket (needs Node 22+)`);process.exit(0)}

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

// Opens the app in a fresh browser context (empty storage) with a fake speech bridge and the given storage.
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
  await send("Page.addScriptToEvaluateOnNewDocument",{source:`
    window.calls=[];
    window.LexiCacheSpeech={canListen:()=>true,listen:(l,id,c)=>calls.push(["listen",id,c]),stopListening:()=>calls.push(["stop"]),
      stopSpeaking(){calls.push(["stopSpeaking"])},offlineStatus:(l,id)=>setTimeout(()=>lexicacheSpeechEvent(id,JSON.stringify({state:"installed"}))),
      ttsStatus:()=>"ready",speak:(text)=>{calls.push(["speak",text]);return "ok"}};
    Object.assign(localStorage,${JSON.stringify(storage)});`},sessionId)
  await send("Page.navigate",{url:origin+"/index.html"},sessionId)
  // Ready when the built-in packs are loaded; the short wait lets the first redraws settle.
  for(let i=0;;i++){
    if(await ev(`document.readyState==="complete"&&typeof resourcesReady!=="undefined"&&resourcesReady`).catch(()=>false))break
    if(i>150)throw Error("the app did not load")
    await sleep(100)
  }
  await sleep(300)
  await ev(`page="Translate";render();1`)
  const app={ev,errors,
    fire:(id,state,text)=>ev(`lexicacheSpeechEvent(${id},${JSON.stringify(JSON.stringify(text===undefined?{state}:{state,text}))});1`),
    box:()=>ev(`document.querySelector("#tr-input").value`),
    out:()=>ev(`document.querySelector("#tr-output").textContent`),
    tap:()=>ev(`document.querySelector("[data-tr-mic]").click();1`),
    clear:()=>ev(`document.querySelector("[data-tr-clear]").click();1`),
    lastListen:()=>ev(`calls.filter(c=>c[0]==="listen").at(-1)[1]`),
    listening:()=>ev(`!!document.querySelector(".mic.listening")`),
    type:t=>ev(`{const b=document.querySelector("#tr-input");b.focus();b.value=${JSON.stringify(t)};b.dispatchEvent(new Event("input",{bubbles:true}))};1`),
    // A session's closing state, then a moment for the listen() promise and the page to follow.
    end:async(id,state="end")=>{await app.fire(id,state);await sleep(50)},
  }
  return app
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function check(name,got,want){
  const ok=same(got,want)
  if(!ok)fails++
  console.log(ok?"PASS":"FAIL",name,ok?"":`got ${JSON.stringify(got)} want ${JSON.stringify(want)}`)
}
// For a change that comes after a timer: waits up to ms for the value, then checks it.
async function eventually(name,read,want,ms=3000){
  const until=Date.now()+ms
  let got=await read()
  while(!same(got,want)&&Date.now()<until){await sleep(50);got=await read()}
  check(name,got,want)
}

try{
  // ===== Voice typing (online mode, so nothing translates as you type) =====
  {
    const a=await openApp({trMode:"online"})
    console.log("Translator voice typing")

    // Phrases across pauses: partials replace each other, finals are added.
    await a.tap();let id=await a.lastListen()
    check("listen asks for a continuous session",await a.ev(`calls.at(-1)[2]`),true)
    check("listening shown",await a.listening(),true)
    await a.fire(id,"listening");await a.fire(id,"partial","hello");await a.fire(id,"partial","hello world")
    check("partial shown",await a.box(),"hello world")
    await a.fire(id,"final","hello world");await a.fire(id,"partial","how");await a.fire(id,"final","how are you")
    check("two phrases",await a.box(),"hello world how are you")
    await a.end(id)
    check("stopped after end",await a.listening(),false)
    check("clear button visible",await a.ev(`!document.querySelector("[data-tr-clear]").hidden`),true)

    // Clear, then a second message.
    await a.clear()
    check("cleared",await a.box(),"")
    check("clear button hidden",await a.ev(`document.querySelector("[data-tr-clear]").hidden`),true)
    await a.tap();id=await a.lastListen()
    await a.fire(id,"partial","second");await a.fire(id,"final","second message");await a.end(id)
    check("second message",await a.box(),"second message")

    // Clear in the middle of a phrase: words heard before the clear are dropped.
    await a.clear();await a.tap();id=await a.lastListen()
    await a.fire(id,"partial","one two");await a.clear()
    await a.fire(id,"partial","one two three");await a.fire(id,"final","one two three four")
    check("clear mid-phrase",await a.box(),"three four")
    await a.fire(id,"partial","five");await a.fire(id,"final","five six")
    check("next phrase after clear",await a.box(),"three four five six")
    await a.end(id)

    // Typing in the middle of a phrase keeps the edit.
    await a.clear();await a.tap();id=await a.lastListen()
    await a.fire(id,"partial","alpha beta")
    await a.ev(`{const b=document.querySelector("#tr-input");b.value="alpha beta, X";b.dispatchEvent(new Event("input",{bubbles:true}))};1`)
    await a.fire(id,"partial","alpha beta gamma");await a.fire(id,"final","alpha beta gamma delta")
    check("edit mid-phrase",await a.box(),"alpha beta, X gamma delta")
    await a.end(id)

    // Stop, then tap again at once: a new session starts, and the old one's last words still arrive.
    await a.clear();await a.tap();const first=await a.lastListen()
    await a.fire(first,"partial","first")
    await a.tap()
    check("stop sent",await a.ev(`calls.at(-1)[0]`),"stop")
    check("button off after stop tap",await a.listening(),false)
    await a.tap()
    const second=await a.lastListen()
    check("new session started",second!==first,true)
    check("button on for new session",await a.listening(),true)
    await a.fire(first,"final","first message");await a.end(first,"stopped")
    check("old session ending leaves new one on",await a.listening(),true)
    await a.fire(second,"partial","and more");await a.fire(second,"final","and more words")
    check("both messages",await a.box(),"first message and more words")
    await a.tap();await a.end(second,"stopped")
    check("all stopped",await a.listening(),false)

    // A phone that never answers a stop: the session is "stopping" until the 4 s fallback ends it.
    await a.clear();await a.tap();id=await a.lastListen()
    await a.fire(id,"partial","lost");await a.tap()
    check("stopping is not listening",await a.ev(`listeningNow()`),false)
    check("stopping is still active",await a.ev(`speechActive()`),true)
    await sleep(2000)
    check("no fallback before 4 s",await a.ev(`speechSession!==null`),true)
    await eventually("fallback ended session",()=>a.ev(`speechSession===null`),true,3500)
    check("partial text kept",await a.box(),"lost")
    await a.tap();id=await a.lastListen()
    await a.fire(id,"final","fresh");await a.end(id)
    check("new message after fallback",await a.box(),"lost fresh")

    // Dictionary voice search.
    console.log("Dictionary voice search")
    await a.ev(`page="Dictionary";render();document.querySelector("#mic").click();1`);id=await a.lastListen()
    await a.fire(id,"partial","hou")
    check("partial in search box",await a.ev(`document.querySelector("form input").value`),"hou")
    await a.fire(id,"final","house");await a.end(id)
    check("dictionary search box",await a.ev(`document.querySelector("form input").value`),"house")

    // Speaking and listening exclude each other: the microphone would hear the voice.
    console.log("Speaking and listening")
    const names=()=>a.ev(`calls.map(c=>c[0])`)
    await a.ev(`page="Translate";render();1`)
    await a.clear()
    await a.ev(`calls.length=0;1`)
    await a.tap();id=await a.lastListen()
    await a.fire(id,"partial","hola")
    await a.ev(`document.querySelector("[data-tr-say]").click();1`)
    check("translator: Listen stops the microphone first",await names(),["stopSpeaking","listen","stop","stopSpeaking","speak"])
    check("translator: microphone shown off",await a.listening(),false)
    await a.fire(id,"final","hola amigo");await a.end(id)
    check("translator: words on their way still added",await a.box(),"hola amigo")
    await a.ev(`calls.length=0;document.querySelector("[data-tr-say]").click();1`)
    await a.tap();id=await a.lastListen()
    check("translator: the microphone stops speaking first",(await names()).slice(-2),["stopSpeaking","listen"])
    await a.tap();await a.end(id)
    await a.ev(`page="Dictionary";render();calls.length=0;document.querySelector("#mic").click();1`);id=await a.lastListen()
    await a.ev(`document.querySelector("article .speak[data-speak]").click();1`)
    check("dictionary: Listen stops the microphone first",(await names()).slice(-3),["stop","stopSpeaking","speak"])
    await a.end(id)
    await a.ev(`calls.length=0;document.querySelector("article .speak[data-speak]").click();document.querySelector("#mic").click();1`);id=await a.lastListen()
    check("dictionary: the microphone stops speaking first",(await names()).slice(-2),["stopSpeaking","listen"])
    await a.ev(`document.querySelector("#mic").click();1`);await a.end(id)
    check("no page errors",a.errors,[])
  }

  // ===== Translate as you type (offline mode, engine and worker stubbed) =====
  {
    const catalog={date:"x",base:"x",pairs:{"en-hu":{model:{name:"m",path:"p",size:1}}}}
    const a=await openApp({trMode:"offline",trFrom:"en",trTo:"hu",bergamotCatalog:JSON.stringify(catalog)})
    console.log("Translate as you type")
    await a.ev(`trDownloaded=new Set(["en-hu"]);startEngine=async()=>{};prepareRoute=async()=>{};window.workerCalls=0;
      callWorker=async m=>{workerCalls++;await new Promise(r=>setTimeout(r,300));return m.texts.map(t=>t.toUpperCase())};render();1`)

    await a.type("hello");await sleep(100);await a.type("hello there")
    await eventually("auto translated",a.out,"HELLO THERE")
    await sleep(500)
    check("one call for quick typing",await a.ev(`workerCalls`),1)
    check("focus kept",await a.ev(`document.activeElement.id`),"tr-input")
    check("copy button",await a.ev(`!!document.querySelector("[data-tr-copy]")`),true)

    // A change while the first translation runs: the latest text wins, line breaks survive.
    await a.type("a");await sleep(500);await a.type("a\nb")
    await eventually("reruns after change",a.out,"A\nB")

    // Clear while a translation runs: its result is dropped.
    await a.type("long text");await sleep(500);await a.clear()
    await sleep(800)
    check("cleared output stays empty",await a.out(),"")
    check("copy hidden when empty",await a.ev(`!!document.querySelector("[data-tr-copy]")`),false)

    await a.type("mic test")
    await a.tap();const id=await a.lastListen()
    await a.fire(id,"partial","spoken");await a.fire(id,"final","spoken words");await a.end(id)
    await eventually("voice input translated",a.out,"MIC TEST SPOKEN WORDS")

    // Models not on the device: typing does not start a download.
    await a.ev(`trDownloaded=new Set();workerCalls=0;1`);await a.type("not downloaded");await sleep(1000)
    check("no auto download",[await a.out(),await a.ev(`workerCalls`)],["MIC TEST SPOKEN WORDS",0])
    check("no page errors",a.errors,[])
  }
}catch(error){fails++;console.error("FAIL",error.stack||error.message)}

await cleanup()
console.log(fails?`${fails} voice typing check(s) failed`:"Voice typing checks passed")
process.exit(fails?1:0)
