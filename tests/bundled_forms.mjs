// Drives the real app in headless Chrome over the DevTools protocol and checks the forms lent by the
// definition packs that ship with the app. A word from a translation pack has no forms of its own. With
// no packs installed, opening it shows the forms of the bundled pack's entry for that word: a Conjugation
// (verbs) or Forms tab, the same tables at the end of Meanings below the synonyms and antonyms, and a
// credit line. The pack is read, not installed. A word with no bundled entry gets no forms.
// Run: node tests/bundled_forms.mjs   Skips (exit 0) when no Chrome or Chromium is found; CHROME_BIN overrides.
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
if(!chromeBin){console.log("SKIP bundled forms checks: no Chrome or Chromium found (set CHROME_BIN to use one)");process.exit(0)}
if(typeof WebSocket!=="function"){console.log(`SKIP bundled forms checks: Node ${process.version} has no built-in WebSocket (needs Node 22+)`);process.exit(0)}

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


// Opens the app on the Dictionary page in a fresh browser context, so no service worker or stored
// pack from another run is used.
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
  for(let i=0;;i++){
    if(await ev(`document.readyState==="complete"&&typeof resourcesReady!=="undefined"&&resourcesReady`).catch(()=>false))break
    if(i>150)throw Error("the app did not load")
    await sleep(100)
  }
  await sleep(300)
  return {ev,errors}
}

// Shows the entry for a word as a user does: type it, then pick it from the list for its language.
// Waits until a forms tab appears, or for `settle` ms when none is expected.
async function look(a,word,lang,settle=0){
  await a.ev(`{const i=document.querySelector("form input");i.value=${JSON.stringify(word)};i.dispatchEvent(new Event("input",{bubbles:true}))};1`)
  const picked=await a.ev(`(()=>{const b=[...document.querySelectorAll("aside button[data-index]")].find(b=>
    b.firstChild.textContent===${JSON.stringify(word)}&&b.querySelector("small").textContent.startsWith(${JSON.stringify(lang.toUpperCase()+" ")}));
    if(b)b.click();return !!b})()`)
  if(!picked)throw Error(`${word} (${lang}) is not in the word list`)
  const hasTab=`!!document.querySelector('.tabs [data-tab="Conjugation"],.tabs [data-tab="Forms"]')`
  if(settle)await sleep(settle)
  else for(let i=0;i<150&&!await a.ev(hasTab);i++)await sleep(100)
  return a.ev(`(()=>{const q=s=>document.querySelector("article "+s), inline=q(".forms-inline"), thesaurus=q(".thesaurus")
    return {headword:q("h1")?.textContent, pos:q(".meta .pill")?.textContent,
      tabs:[...document.querySelectorAll(".tabs button")].map(b=>b.textContent),
      inline:inline?.querySelector("h2")?.textContent??null, tables:inline?.querySelectorAll("table").length??0,
      cells:inline?[...inline.querySelectorAll("td,dd")].map(c=>c.textContent.trim()):[],
      thesaurus:!!thesaurus,
      belowThesaurus:!!(inline&&thesaurus&&thesaurus.compareDocumentPosition(inline)&Node.DOCUMENT_POSITION_FOLLOWING),
      credit:q(".forms-credit")?.textContent.replace(/\\s+/g," ").trim()??null,
      creditLinks:[...document.querySelectorAll("article .forms-credit a")].map(l=>l.href)}})()`)
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function check(name,got,want){
  const ok=same(got,want)
  if(!ok)fails++
  console.log(ok?"PASS":"FAIL",name,ok?"":`got ${JSON.stringify(got)} want ${JSON.stringify(want)}`)
}
const hasAll=(cells,words)=>words.filter(w=>!cells.includes(w))
// The credit names the pack and the Wiktionary/Kaikki CC BY-SA 4.0 source.
function checkCredit(label,r,packName){
  check(label+": credit names the pack",r.credit?.includes(packName)??false,true)
  check(label+": credit names Wiktionary, Kaikki and CC BY-SA 4.0",["Wiktionary","Kaikki","CC BY-SA 4.0"].every(t=>r.credit?.includes(t)),true)
  check(label+": credit links Kaikki and the licence",["https://kaikki.org/","https://creativecommons.org/licenses/by-sa/4.0/"]
    .every(u=>r.creditLinks.some(l=>l.startsWith(u))),true)
}

try{
  // ===== Spanish verbs from a translation pack =====
  console.log("Spanish verbs")
  const a=await openApp({source:"es",target:"en"})
  check("no packs installed",await a.ev(`packs.length`),0)
  for(const word of ["vestir","ayudar","comer","vestirse"]){
    const r=await look(a,word,"es")
    check(word+": entry comes from a translation pack",[r.headword,r.pos],[word,"translation"])
    check(word+": Conjugation tab between Meanings and Grammar",r.tabs,["Meanings","Conjugation","Grammar"])
    check(word+": Conjugation section in Meanings",r.inline,"Conjugation")
    check(word+": tables in the Conjugation section",r.tables>0,true)
    if(r.thesaurus)check(word+": section below the synonyms and antonyms",r.belowThesaurus,true)
    checkCredit(word,r,"Spanish dictionary")
  }
  // vestirse has no entry of its own; vestir lists it as an infinitive.
  check("vestirse shows the forms of vestir",hasAll((await look(a,"vestirse","es")).cells.join(" ").split(/[\s,]+/),["visto","viste"]),[])

  // comer is both a verb and a noun (el comer) in the pack; the verb has the forms.
  const comer=await look(a,"comer","es")
  check("comer has synonyms and antonyms above its forms",[comer.thesaurus,comer.belowThesaurus],[true,true])
  check("comer: present tense in Meanings",hasAll(comer.cells,["como","comes","come","comemos"]),[])
  await a.ev(`document.querySelector('.tabs [data-tab="Conjugation"]').click();1`)
  const tabView=await a.ev(`({active:document.querySelector(".tabs .active")?.textContent,
    cells:[...document.querySelectorAll("article td")].map(c=>c.textContent.trim()),credit:!!document.querySelector("article .forms-credit")})`)
  check("comer: Conjugation tab opens",tabView.active,"Conjugation")
  check("comer: present tense in the Conjugation tab",hasAll(tabView.cells,["como","comes","come","comemos"]),[])
  check("comer: credit in the Conjugation tab",tabView.credit,true)
  await a.ev(`document.querySelector('.tabs [data-tab="Meanings"]').click();1`)

  // ===== A Spanish noun: a Forms tab =====
  console.log("Spanish noun")
  const casa=await look(a,"casa","es")
  check("casa: from a translation pack",casa.pos,"translation")
  check("casa: Forms tab",casa.tabs,["Meanings","Forms","Grammar"])
  check("casa: Forms section in Meanings",casa.inline,"Forms")
  check("casa: plural shown",casa.cells.includes("casas"),true)

  // ===== No bundled entry: nothing lent =====
  // The Spanish pack is already loaded, so a lent tab would appear well within the wait.
  console.log("No bundled entry")
  const none=await look(a,"ahuyentar","es",1500)
  check("ahuyentar: from a translation pack",[none.headword,none.pos],["ahuyentar","translation"])
  check("ahuyentar: no forms tab",none.tabs,["Meanings","Grammar"])
  check("ahuyentar: no forms section or credit",[none.inline,none.credit],[null,null])
  check("still no packs installed",await a.ev(`packs.length`),0)
  check("no page errors (Spanish)",a.errors,[])

  // ===== Other languages =====
  console.log("German and English")
  const b=await openApp({source:"de",target:"en"})
  const sprechen=await look(b,"sprechen","de")
  check("sprechen: from a translation pack",sprechen.pos,"translation")
  check("sprechen: Conjugation tab",sprechen.tabs,["Meanings","Conjugation","Grammar"])
  check("sprechen: present tense",hasAll(sprechen.cells,["spreche","sprichst","spricht","sprechen"]),[])
  checkCredit("sprechen",sprechen,"German dictionary")
  const haus=await look(b,"Haus","de")
  check("Haus: Forms tab",[haus.pos,haus.tabs],["translation",["Meanings","Forms","Grammar"]])
  check("Haus: plural shown",haus.cells.join(" ").includes("Häuser"),true)
  check("no page errors (German)",b.errors,[])

  const c=await openApp({source:"en",target:"es"})
  const eat=await look(c,"eat","en")
  check("eat: from a translation pack",eat.pos,"translation")
  check("eat: Conjugation tab",eat.tabs,["Meanings","Conjugation","Grammar"])
  check("eat: past and participle shown",hasAll(eat.cells.join(" ").split(/[\s,]+/),["eats","ate","eaten"]),[])
  checkCredit("eat",eat,"English dictionary")
  check("no page errors (English)",c.errors,[])
}catch(error){fails++;console.error("FAIL",error.stack||error.message)}

await cleanup()
console.log(fails?`${fails} bundled forms check(s) failed`:"Bundled forms checks passed")
process.exit(fails?1:0)
