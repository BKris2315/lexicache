"use strict"
// Offline translation with Mozilla's Firefox Translations engine (Bergamot) and models. The
// engine ships with the app (vendor/bergamot-translator.wasm, 5 MB); each language direction
// downloads once from Mozilla's public model registry and stays on the device. Online mode
// hands the text to Google Translate in the system browser.
const REGISTRY="https://storage.googleapis.com/moz-fx-translations-data--303e-prod-translations-data/db/models.json"
let trCatalog=null, trWorker=null, trReady=null, trBusy=false, trCalls=0
const trPending=new Map(), trLoaded=new Set()
try{trCatalog=JSON.parse(localStorage.bergamotCatalog||"null")}catch{}

// On-device storage for the engine and model files.
const modelDB=new Promise((resolve,reject)=>{
  const request=indexedDB.open("lexicache-models",1)
  request.onupgradeneeded=()=>request.result.createObjectStore("files",{keyPath:"key"})
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
})
async function modelStore(action,value){
  const db=await modelDB
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("files",action==="get"||action==="getAll"?"readonly":"readwrite")
    const request=tx.objectStore("files")[action](value)
    tx.oncomplete=()=>resolve(request.result)
    tx.onabort=tx.onerror=()=>reject(tx.error)
  })
}

// Released models per direction from Mozilla's registry, the same exports Firefox ships.
const FILE_TYPES={model:"model",lexicalShortlist:"lex",vocab:"vocab",srcVocab:"srcvocab",trgVocab:"trgvocab"}
async function loadCatalog(){
  const registry=JSON.parse(decode(await fetchRemote(REGISTRY,null,5_000_000)))
  const pairs={}
  for(const [key,list] of Object.entries(registry.models||{})){
    const release=list.find(m=>m.releaseStatus==="Release")
    // Plain language codes only; script variants such as zh_hant are left out.
    if(!release||!/^[a-z]{2,3}-[a-z]{2,3}$/.test(key))continue
    const files={}
    for(const [type,file] of Object.entries(release.files||{}))if(FILE_TYPES[type]&&file?.path)
      files[FILE_TYPES[type]]={name:file.path.split("/").pop(),path:file.path,size:file.uncompressedSize||0}
    if(files.model&&(files.vocab||files.srcvocab&&files.trgvocab))pairs[key]=files
  }
  assertPack(Object.keys(pairs).length,"No offline languages are available.")
  trCatalog={date:new Date().toISOString().slice(0,10),base:registry.baseUrl,pairs}
  try{localStorage.bergamotCatalog=JSON.stringify(trCatalog)}catch{}
}
const trLanguages=()=>trCatalog?.pairs?[...new Set(Object.keys(trCatalog.pairs).flatMap(k=>k.split("-")))]:[]
// A direct model, or two through English.
function trRoute(from,to){
  const has=k=>trCatalog?.pairs[k]
  if(has(from+"-"+to))return [from+"-"+to]
  if(from!=="en"&&to!=="en"&&has(from+"-en")&&has("en-"+to))return [from+"-en","en-"+to]
  return null
}
const routeSize=route=>route.reduce((n,k)=>n+Object.values(trCatalog.pairs[k]).reduce((m,f)=>m+f.size,0),0)

function callWorker(message,transfer){
  return new Promise((resolve,reject)=>{
    const id=++trCalls
    trPending.set(id,{resolve,reject})
    trWorker.postMessage({...message,id},transfer||[])
  })
}
async function fetchStored(key,path,size,progress){
  const stored=await modelStore("get",key)
  if(stored?.path===path)return stored.data
  // Registry files are gzip-compressed; they are unpacked once and stored ready to use.
  // The registry states sizes for model files only; vocabularies and shortlists are a few MB.
  let bytes=await fetchRemote(trCatalog.base+"/"+path,progress,size?size+1_000_000:60_000_000)
  if(path.endsWith(".gz"))bytes=fflate.gunzipSync(bytes)
  const data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
  await modelStore("put",{key,path,size:data.byteLength,data})
  return data
}
function startEngine(progress){
  trReady??=(async()=>{
    const wasm=await (await readPack("vendor/bergamot-translator.wasm")).arrayBuffer()
    trWorker=new Worker("translate-worker.js")
    trWorker.onmessage=({data})=>{
      const call=trPending.get(data.id)
      trPending.delete(data.id)
      if(data.error)call?.reject(Error(data.error));else call?.resolve(data.result)
    }
    await callWorker({type:"init",wasm:wasm.slice(0)})
  })().catch(error=>{trReady=null;throw error})
  return trReady
}
async function prepareRoute(route,progress){
  for(const key of route){
    if(trLoaded.has(key))continue
    const files={}, entries=Object.entries(trCatalog.pairs[key])
    let done=0
    for(const [type,file] of entries){
      files[type]=await fetchStored(key+"/"+type,file.path,file.size,(n,total)=>progress(key,done+n,routeSize([key])))
      done+=file.size
    }
    // Copied into the worker; the stored originals stay intact for the next start.
    await callWorker({type:"load",key,files,modelName:trCatalog.pairs[key].model.name})
    trLoaded.add(key)
  }
}

function googleURL(from,to,text){
  return `https://translate.google.com/?sl=${encodeURIComponent(from||"auto")}&tl=${encodeURIComponent(to)}&text=${encodeURIComponent(text)}&op=translate`
}

// Stored size of a desktop engine's models; Opus-MT counts one direction.
function engineSize(engine,from,to){
  const part=engine==="opus"?`/opus-mt-${from?from+"-"+to+"/":""}`:engine==="nllb"?"/nllb":"/m2m100"
  return [...hfSizes].filter(([k])=>k.includes(part)).reduce((n,[,v])=>n+v,0)
}
function trStatus(offline,hf,from,to,route){
  return offline&&from===to?"Choose two different languages.":hf?"":
    offline&&!route?"No offline model for this pair. Switch to Online.":
    offline&&route.some(k=>!trDownloaded.has(k))?`First use downloads ${(routeSize(route.filter(k=>!trDownloaded.has(k)))/1e6).toFixed(0)} MB${route.length>1?" (via English)":""}.`:
    offline&&route.length>1?"Translated via English.":""
}
// The translator's current settings, read from the page.
function trCurrent(){
  const offline=localStorage.trMode!=="online"
  const engine=offline&&DESKTOP&&ENGINES[localStorage.trEngine]?localStorage.trEngine:"bergamot"
  const from=$("#tr-from")?.value, to=$("#tr-to")?.value
  const route=!offline||!from?null:engine==="bergamot"?(trCatalog?trRoute(from,to):null):[from+"-"+to]
  return {offline,engine,from,to,route}
}
// Opus-MT may also go through English, so either way counts.
const modelsHere=(engine,from,to,route)=>engine==="bergamot"?route.every(k=>trDownloaded.has(k)):
  engineSize(engine,from,to)>0||engine==="opus"&&engineSize(engine,from,"en")>0&&engineSize(engine,"en",to)>0
// Translating as you type needs the models on the device: a first download starts only from the button.
function canTranslateNow(){
  const {offline,engine,from,to,route}=trCurrent()
  return !!(offline&&route&&from!==to&&modelsHere(engine,from,to,route))
}

function showTranslate(){
  const mode=localStorage.trMode==="online"?"online":"offline"
  const offline=mode==="offline"
  // Desktop apps can choose a larger engine; phones and the browser use Firefox Translations.
  const engine=offline&&DESKTOP&&ENGINES[localStorage.trEngine]?localStorage.trEngine:"bergamot"
  const hf=engine!=="bergamot"
  const langs=hf?ENGINES[engine].langs():offline?trLanguages():codes
  const pick=(key,fallback)=>{const v=localStorage[key];return (offline?langs.includes(v):isLang(v))?v:fallback}
  const from=pick("trFrom",langs.includes("en")?"en":langs[0]||"en"), to=pick("trTo",langs.includes("hu")&&from!=="hu"?"hu":"en")
  const options=(selected)=>offline?langs.map(c=>[c,languages[c]]).sort((a,b)=>a[1].localeCompare(b[1]))
    .map(([c,n])=>`<option value="${c}" ${c===selected?"selected":""}>${escapeText(n)}</option>`).join(""):languageOptions(selected)
  const route=hf?[from+"-"+to]:offline&&trCatalog?trRoute(from,to):null
  article.innerHTML=`<div class="row"><h2>Translate</h2>
      <div class="levels tr-mode" role="group" aria-label="Translation mode">${[["offline","Offline"],["online","Online"]].map(([id,label])=>
        `<button data-tr-mode="${id}" aria-pressed="${mode===id}" class="${mode===id?"active":""}">${label}</button>`).join("")}</div></div>
    ${offline&&DESKTOP?`<div class="row"><label>Engine<select id="tr-engine">${Object.entries(ENGINES).map(([id,e])=>
      `<option value="${id}" ${id===engine?"selected":""}>${escapeText(e.label)}</option>`).join("")}</select></label></div>`:""}
    <p class="muted">${hf?escapeText(ENGINES[engine].note)+". Runs on this device; the engine and model download once, then work without internet.":offline?"On this device with Mozilla's Firefox Translations models. Each language direction downloads once (about 36 MB) and then works without internet.":
      "Opens Google Translate in your browser. The text is sent to Google."}</p>
    ${offline&&!hf&&!trCatalog?'<p><button class="primary" data-tr-catalog>Load the offline languages</button></p><p id="tr-status" role="status"></p>':`
    <div class="row tr-pair"><label>From<select id="tr-from">${options(from)}</select></label>
      <button type="button" class="swap" data-tr-swap aria-label="Swap languages">⇄</button>
      <label>To<select id="tr-to">${options(to)}</select></label></div>
    <div class="tr-box"><textarea id="tr-input" rows="6" placeholder="Type, paste or speak…" lang="${from}">${escapeText(trText)}</textarea>
      <button type="button" class="tr-clear" data-tr-clear aria-label="Clear text" title="Clear text" ${trText?"":"hidden"}>×</button>
      <div class="tr-tools">${canListen()?`<button type="button" class="mic ${listeningNow()?"listening":""}" data-tr-mic aria-label="Speak" title="Speak">${micIcon}</button>`:""}
      ${canSpeak()?`<button type="button" class="speak" data-tr-say="input" aria-label="Listen" title="Listen">${speakerIcon}</button>`:""}</div></div>
    <div class="row tr-actions">${offline?`<button class="primary" data-tr-go ${route&&from!==to?"":"disabled"}>Translate</button>`:
      `<a class="button primary" id="tr-google" target="_blank" rel="noopener noreferrer" href="${escapeText(googleURL(from,to,trText))}">Open in Google Translate ↗</a>`}
      <small id="tr-status" role="status" class="muted">${trStatus(offline,hf,from,to,route)}</small></div>
    ${offline?`<div id="tr-output" class="tr-output" lang="${to}" aria-live="polite">${escapeText(trResult)}</div>
      <div class="row" id="tr-result-tools">${resultTools(to)}</div>`:""}`}
    ${hf?`<section><h3>Downloaded</h3>${engineSize(engine)?`<div class="resource row"><span>${escapeText(ENGINES[engine].label)} · ${(engineSize(engine)/1e6).toFixed(0)} MB</span>
        <button data-tr-remove-engine="${engine}">Remove</button></div>`:'<p class="muted">Nothing yet.</p>'}
      <small>Runtime: <a href="https://github.com/huggingface/transformers.js" target="_blank" rel="noopener noreferrer">Transformers.js ↗</a> · Apache-2.0 · models from <a href="https://huggingface.co/Xenova" target="_blank" rel="noopener noreferrer">Hugging Face ↗</a></small></section>`:
    offline?`<section><h3>Downloaded languages</h3>${[...trDownloaded].sort().map(k=>{
      const [a,b]=k.split("-")
      return `<div class="resource row"><span>${escapeText(languages[a])} → ${escapeText(languages[b])} · ${(trSizes.get(k)/1e6).toFixed(0)} MB</span>
        <button data-tr-remove="${k}">Remove</button></div>`
    }).join("")||'<p class="muted">None yet.</p>'}
      <small>Engine and models: <a href="https://github.com/mozilla/translations" target="_blank" rel="noopener noreferrer">Firefox Translations ↗</a> by Mozilla · MPL-2.0${trCatalog?` · list from ${escapeText(trCatalog.date)} · <button class="link" data-tr-catalog>Refresh</button>`:""}</small></section>`:""}`
}

let trText="", trResult="", trDownloaded=new Set(), trSizes=new Map(), hfSizes=new Map()
let trAgain=false, trTimer=0, trGeneration=0
const resultTools=to=>trResult?`<button data-tr-copy>Copy</button>${speakButton(trResult,to,"Listen to the translation")}`:""
// Shows the translation without redrawing the page, so typing and voice input go on undisturbed.
function showResult(){
  const out=$("#tr-output"), tools=$("#tr-result-tools")
  if(out)out.textContent=trResult
  if(tools)tools.innerHTML=resultTools($("#tr-to")?.value)
}
// After any change to the text: the clear button, the Google link, and translation as you type.
function textChanged(){
  const clear=$("[data-tr-clear]")
  if(clear)clear.hidden=!trText
  const link=$("#tr-google")
  if(link)link.href=googleURL($("#tr-from").value,$("#tr-to").value,trText)
  clearTimeout(trTimer)
  if(!trText.trim()){
    trGeneration++
    if(trResult){trResult="";showResult()}
    return
  }
  if(canTranslateNow())trTimer=setTimeout(runTranslation,450)
}

// Voice typing. A phrase goes after the text that was in the box when it began; its partial
// results replace each other until the phrase is final. When the user edits or clears the box
// mid-phrase, the words heard so far belong to the edit: later results of the phrase skip them.
const dictation={base:null,phrase:"",skip:0}
const wordsOf=text=>String(text||"").trim().split(/\s+/).filter(Boolean)
function dictate(text,partial){
  const box=$("#tr-input")
  const phrase=wordsOf(text).slice(dictation.skip).join(" ")
  if(dictation.base===null)dictation.base=box?box.value:trText
  const base=dictation.base
  trText=!phrase?base:!base||/\s$/.test(base)?base+phrase:base+" "+phrase
  dictation.phrase=phrase
  if(!partial)Object.assign(dictation,{base:null,phrase:"",skip:0})
  if(box){box.value=trText;box.scrollTop=box.scrollHeight}
  textChanged()
}
// The phrase in progress now belongs to the text in the box.
function keepPhrase(){
  dictation.skip+=wordsOf(dictation.phrase).length
  dictation.base=null
  dictation.phrase=""
}
function clearTranslator(){
  keepPhrase()
  stopSpeaking()
  trText="";trResult=""
  const box=$("#tr-input")
  if(box){box.value="";if(!speechActive())box.focus()}
  showResult()
  textChanged()
}

async function refreshDownloaded(){
  const files=await modelStore("getAll").catch(()=>[])
  trDownloaded=new Set(); trSizes=new Map(); hfSizes=new Map()
  for(const f of files){
    if(f.key.startsWith("hf-")){hfSizes.set(f.key,f.size);continue}
    const pair=f.key.split("/")[0]
    if(f.key==="engine")continue
    trSizes.set(pair,(trSizes.get(pair)||0)+f.size)
    if(f.key.endsWith("/model"))trDownloaded.add(pair)
  }
}

// Translates the text in the box. A change while translating runs it again afterwards.
async function runTranslation(){
  if(trBusy){trAgain=true;return}
  const {engine,from,to,route}=trCurrent(), text=trText
  if(!route||!text.trim()||from===to)return
  const generation=trGeneration
  const say=t=>{const s=$("#tr-status");if(s)s.textContent=t}
  trBusy=true
  // "Translating…" only when it takes a moment, so typing does not make the line flicker.
  const slow=setTimeout(()=>say("Translating…"),400)
  try{
    const before=modelsHere(engine,from,to,route)
    // Paragraph by paragraph, so line breaks survive.
    const parts=text.split(/(\n+)/)
    const texts=parts.filter((p,i)=>i%2===0&&p.trim())
    let out=[]
    if(engine!=="bergamot")out=texts.length?await hfTranslate(engine,from,to,texts,say):[]
    else{
      if(!trReady)say("Starting the translation engine…")
      await startEngine()
      await prepareRoute(route,(key,n,total)=>{const [a,b]=key.split("-");say(`Downloading ${languages[a]} → ${languages[b]}: ${(n/1e6).toFixed(0)} of ${(total/1e6).toFixed(0)} MB…`)})
      out=texts.length?await callWorker({type:"translate",keys:route,texts}):[]
    }
    clearTimeout(slow)
    // Cleared, or the languages changed, while translating.
    if(generation!==trGeneration||$("#tr-from")?.value!==from||$("#tr-to")?.value!==to)return
    let k=0
    trResult=parts.map((p,i)=>i%2===1||!p.trim()?p:out[k++]).join("")
    showResult()
    if(trText!==text)trAgain=true
    if(!before){await refreshDownloaded();render()}
    else say(trStatus(true,engine!=="bergamot",from,to,route))
    if(engine!=="bergamot"&&hfStoreFailed){hfStoreFailed=false;say("Translated, but the model could not be stored on this device, so it will download again next time. Free some space or remove other downloads.")}
  }catch(error){say("Could not translate. "+error.message)}
  finally{
    clearTimeout(slow)
    trBusy=false
    if(trAgain){trAgain=false;if(trText.trim()&&canTranslateNow())runTranslation()}
  }
}

document.addEventListener("input",event=>{
  if(event.target.id!=="tr-input")return
  keepPhrase()
  trText=event.target.value
  textChanged()
})
document.addEventListener("change",event=>{
  if(event.target.id==="tr-engine"){localStorage.trEngine=event.target.value;trResult="";render();textChanged();return}
  if(event.target.id==="tr-from"||event.target.id==="tr-to"){
    localStorage.trFrom=$("#tr-from").value
    localStorage.trTo=$("#tr-to").value
    trResult=""
    render()
    textChanged()
  }
})
document.addEventListener("keydown",event=>{
  if(event.target.id==="tr-input"&&event.key==="Enter"&&(event.ctrlKey||event.metaKey)){event.preventDefault();$("[data-tr-go]")?.click()}
})
document.addEventListener("click",async event=>{
  const button=event.target.closest("button")
  if(!button||page!=="Translate")return
  const d=button.dataset
  if(d.trMode){localStorage.trMode=d.trMode;trResult="";render();textChanged()}
  else if(d.trSwap!==undefined){
    localStorage.trFrom=$("#tr-to").value;localStorage.trTo=$("#tr-from").value
    keepPhrase();trText=trResult||trText;trResult="";render();textChanged()
  }
  else if(d.trGo!==undefined){clearTimeout(trTimer);runTranslation()}
  else if(d.trClear!==undefined)clearTranslator()
  else if(d.trSay!==undefined)speak($("#tr-input").value,$("#tr-from").value,button)
  else if(d.trMic!==undefined){
    const say=t=>{const s=$("#tr-status");if(s)s.textContent=t}
    // A tap while listening stops; the words still on their way are added when they arrive.
    // Once no session is left, a phrase that never became final stays as it is.
    listen($("#tr-from").value,button,dictate,say,true).then(()=>{if(!speechActive())Object.assign(dictation,{base:null,phrase:"",skip:0})})
  }
  else if(d.trCopy!==undefined)navigator.clipboard?.writeText(trResult)
  else if(d.trCatalog!==undefined){
    const status=$("#tr-status")
    if(status)status.textContent="Loading the offline languages…"
    try{await loadCatalog();render()}catch(error){if($("#tr-status"))$("#tr-status").textContent="Could not load. "+error.message}
  }else if(d.trRemoveEngine){
    await removeEngine(d.trRemoveEngine)
    await refreshDownloaded()
    render()
  }else if(d.trRemove){
    for(const f of await modelStore("getAll"))if(f.key.startsWith(d.trRemove+"/"))await modelStore("delete",f.key)
    if(trLoaded.has(d.trRemove)){await callWorker({type:"unload",key:d.trRemove}).catch(()=>{});trLoaded.delete(d.trRemove)}
    await refreshDownloaded()
    render()
  }
})
refreshDownloaded()
