"use strict"
// Listening and speaking for the dictionary and the translator.
// - Android: the phone's own text-to-speech voices and speech recognition, through the
//   LexiCacheSpeech bridge in MainActivity. Both work offline once the language is downloaded
//   on the phone; the app reminds the user when it is not.
// - Windows and the browser: the system voices behind speechSynthesis.
// - Linux: speech-dispatcher through the lexicacheSpeech message handler in linux.py.
// - Desktop apps can also download Piper neural voices and Whisper speech recognition, which run
//   in the app on the ONNX runtime the desktop translation engines use (hf-engines.js).
const androidSpeech=window.LexiCacheSpeech
const linuxSpeech=window.webkit?.messageHandlers?.lexicacheSpeech
const ORT_API="https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0-dev.20250409-89f8206ba4/dist/"
const PIPER_WASM="https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/"
const PIPER_VOICES="https://huggingface.co/rhasspy/piper-voices/resolve/main/"
const SPEECH_FILES={
  "ort.webgpu.min.mjs":[ORT_API,"0e8b345c2fa92adac1a309e0d01fb8ba3aaf1e42140734bbed6f4ffad0bfcfd6","text/javascript"],
  "piper_phonemize.js":[PIPER_WASM,"fef0c2fc442d24fdef5c7c7cc37d5da2314407640fe11ab1bfe347c723dff19b","text/javascript"],
  "piper_phonemize.wasm":[PIPER_WASM,"b777cd107a91d2bcc6a1ea46f2c26a662a7407394fe84589198aeaa83dd7a9d6","application/wasm"],
  "piper_phonemize.data":[PIPER_WASM,"29f1025eb23a5b5c192cd14a6efbce4509402ff265405072ee6f7d1a09b78f8c","application/octet-stream"]
}
// A well-reviewed medium-quality voice where several exist; otherwise the first medium one.
const PIPER_PREFERRED={en:"en_US-lessac-medium",de:"de_DE-thorsten-medium",es:"es_ES-davefx-medium",fr:"fr_FR-siwis-medium",
  it:"it_IT-riccardo-x_low",hu:"hu_HU-anna-medium",nl:"nl_NL-mls-medium",pl:"pl_PL-darkman-medium",pt:"pt_BR-faber-medium"}
const WHISPER={small:{model:"Xenova/whisper-small",label:"Whisper small",size:"about 250 MB, recommended"},
  base:{model:"Xenova/whisper-base",label:"Whisper base",size:"about 80 MB, faster, less accurate"}}
const WHISPER_LANGS=new Set("en de es ru ko fr ja pt tr pl ca nl ar sv it id hi fi vi he uk el ms cs ro da hu ta no th ur hr bg lt la mi ml cy sk te fa lv bn sr az sl kn et mk br eu is hy ne mn bs kk sq sw gl mr pa si km sn yo so af oc ka be tg sd gu am yi lo uz fo ht ps tk nn mt sa lb my bo tl mg as tt haw ln ha ba jw su".split(" "))
const speechFiles=new Map(), notified=new Set()
let piper=null, playing=null, recording=null, speechCalls=0
const speechWaiting=new Map()

const canSpeak=()=>!!(androidSpeech||linuxSpeech||window.speechSynthesis||DESKTOP)
const canListen=()=>!!(androidSpeech?.canListen?.()||DESKTOP&&navigator.mediaDevices?.getUserMedia)
const speechEngine=()=>DESKTOP&&localStorage.ttsEngine==="piper"?"piper":"system"
const whisperSize=()=>WHISPER[localStorage.sttModel]?localStorage.sttModel:"small"
const baseLang=lang=>String(lang||"").split("-")[0]
const speakerIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 9H8L13 5V19L8 15H4ZM16.5 8.5Q19 12 16.5 15.5M19 6Q23.5 12 19 18"/></svg>'
const micIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 5A3 3 0 0 1 15 5V11A3 3 0 0 1 9 11ZM5.5 11A6.5 6.5 0 0 0 18.5 11M12 17.5V21M8.5 21H15.5"/></svg>'
const speakButton=(text,lang,label="Listen")=>canSpeak()&&text?
  `<button type="button" class="speak" data-speak="${escapeText(text).replaceAll('"',"&quot;")}" data-lang="${escapeText(lang)}" aria-label="${label}" title="${label}">${speakerIcon}</button>`:""

// A short message at the bottom of the screen, optionally with one action.
function speechNotice(text,action,run){
  document.querySelector(".speech-notice")?.remove()
  const box=document.createElement("div")
  box.className="speech-notice"
  box.setAttribute("role","status")
  box.innerHTML=`<span>${escapeText(text)}</span>${action?`<button type="button" class="primary">${escapeText(action)}</button>`:""}<button type="button" aria-label="Close">×</button>`
  const [act,close]=action?box.querySelectorAll("button"):[null,box.querySelector("button")]
  act?.addEventListener("click",()=>{box.remove();run()})
  close.addEventListener("click",()=>box.remove())
  document.body.append(box)
  setTimeout(()=>box.remove(),12000)
}
// Reminds once per language, ever; Settings → Speech lists every language's status.
function remindOnce(key,text,action,run){
  let seen=[]
  try{seen=JSON.parse(localStorage.speechReminders||"[]")}catch{}
  if(notified.has(key)||seen.includes(key))return
  notified.add(key)
  try{localStorage.speechReminders=JSON.stringify([...seen,key])}catch{}
  speechNotice(text,action,run)
}
const androidVoiceReminder=lang=>speechNotice(`No ${languages[lang]} voice is installed on this phone. Install it in Android's text-to-speech settings, then try again.`,"Install voices",()=>androidSpeech.installVoices())
const androidTypingReminder=lang=>remindOnce("stt-"+lang,`${languages[lang]} voice typing used the internet. Download it to use it offline.`,"Download",()=>androidSpeech.downloadOffline(lang))

// Android answers asynchronously through this function.
window.lexicacheSpeechEvent=(id,json)=>{
  const call=speechWaiting.get(id)
  if(!call)return
  const data=typeof json==="string"?JSON.parse(json):json
  if(!ongoing.has(data.state))speechWaiting.delete(id)
  call(data)
}
// Messages that do not end a call.
const ongoing=new Set(["partial","listening","final"])
// The current Android listening session. Kept here, not on the button, because a page redraw
// replaces the button while listening continues. A session that was asked to stop is "stopping"
// until the phone hands over its last words; a tap meanwhile starts a new session.
let speechSession=null
const listeningNow=()=>!!speechSession&&!speechSession.stopping||!!recording
const speechActive=()=>!!speechSession||!!recording
function androidCall(method,lang,each,...extra){
  const id=++speechCalls
  const done=new Promise(resolve=>{
    speechWaiting.set(id,data=>{each?.(data);if(!ongoing.has(data.state))resolve(data)})
  })
  androidSpeech[method](lang,id,...extra)
  return Object.assign(done,{id})
}
// Ends a call the phone never answered.
function endCall(id,data){
  const call=speechWaiting.get(id)
  if(call){speechWaiting.delete(id);call(data)}
}
const unmarkMics=()=>document.querySelectorAll(".mic.listening").forEach(b=>b.classList.remove("listening"))
const androidOffline=lang=>androidCall("offlineStatus",lang).then(d=>d.state)

// ----- Speaking -----
function stopSpeaking(){
  androidSpeech?.stopSpeaking()
  window.speechSynthesis?.cancel()
  linuxSpeech?.postMessage(JSON.stringify({action:"stop"}))
  try{playing?.stop()}catch{}
  playing=null
}
async function speak(text,lang,button){
  text=String(text||"").trim()
  if(!text)return
  // The microphone would hear the voice: listening ends first, as a tap on it would.
  stopListening()
  stopSpeaking()
  lang=baseLang(lang)
  if(speechEngine()==="piper"){
    const say=t=>speechNotice(t)
    try{
      if(await piperVoiceFor(lang)){button?.classList.add("busy");await piperSpeak(text,lang,say);return}
      remindOnce("piper-"+lang,`No natural voice for ${languages[lang]}; using the system voice.`)
    }catch(error){speechNotice("Could not speak. "+error.message);return}
    finally{button?.classList.remove("busy")}
  }
  if(androidSpeech){
    const result=androidSpeech.speak(text,lang)
    if(result==="missing"||result==="unsupported")androidVoiceReminder(lang)
    else if(result==="starting")speechNotice("The voice is still starting. Try again in a moment.")
    else if(result!=="ok")speechNotice("Text-to-speech is not available on this phone.","Open settings",()=>androidSpeech.installVoices())
    return
  }
  if(window.speechSynthesis){
    const voices=speechSynthesis.getVoices()
    const voice=voices.find(v=>baseLang(v.lang).toLowerCase()===lang&&v.localService)||voices.find(v=>baseLang(v.lang).toLowerCase()===lang)
    if(!voice&&voices.length){
      speechNotice(DESKTOP?`No ${languages[lang]} voice is installed. Add one in Windows Settings → Time & language → Speech, or download a natural voice in LexiCache Settings.`:
        `Your browser has no ${languages[lang]} voice.`)
      return
    }
    const utterance=new SpeechSynthesisUtterance(text)
    utterance.lang=voice?.lang||lang
    if(voice)utterance.voice=voice
    speechSynthesis.speak(utterance)
    return
  }
  if(linuxSpeech){linuxSpeech.postMessage(JSON.stringify({action:"speak",text,lang}));return}
  speechNotice("No voice is available. Download a natural voice in Settings.","Open Settings",()=>{page="Settings";render()})
}

// ----- Pinned downloads shared by Piper and Whisper (desktop only) -----
async function downloadWithProgress(url,say,label){
  const response=await fetch(url,{credentials:"omit"})
  if(!response.ok)throw Error(`Download failed (${response.status}).`)
  const total=+response.headers.get("content-length")||0, reader=response.body.getReader(), parts=[]
  let received=0, shown=0
  for(;;){
    const {done,value}=await reader.read()
    if(done)break
    parts.push(value);received+=value.length
    if(label&&received-shown>2e6){shown=received;say(`Downloading ${label}: ${(received/1e6).toFixed(0)}${total?" of "+(total/1e6).toFixed(0):""} MB…`)}
  }
  return await new Blob(parts).arrayBuffer()
}
async function speechFile(name,say){
  if(speechFiles.has(name))return speechFiles.get(name)
  const [base,hash,type]=SPEECH_FILES[name]
  let stored=await modelStore("get","speech-runtime/"+name)
  if(!stored){
    const data=await downloadWithProgress(base+name,say,"the speech engine")
    assertPack(await sha256(data)===hash,"The downloaded speech engine does not match its expected checksum.")
    stored={key:"speech-runtime/"+name,path:name,size:data.byteLength,data}
    await modelStore("put",stored)
  }
  const url=URL.createObjectURL(new Blob([stored.data],{type}))
  speechFiles.set(name,url)
  return url
}

// ----- Piper voices -----
async function piperCatalog(){
  try{const c=JSON.parse(localStorage.piperVoices||"null");if(c)return c}catch{}
  const all=await (await fetch(PIPER_VOICES+"voices.json",{credentials:"omit"})).json()
  const quality={medium:0,high:1,low:2,x_low:3}, voices={}
  for(const [key,v] of Object.entries(all)){
    const lang=v.language?.family, file=Object.keys(v.files||{}).find(f=>f.endsWith(".onnx"))
    if(!lang||!file)continue
    const size=v.files[file].size_bytes, current=voices[lang]
    const better=key===PIPER_PREFERRED[lang]||!current||current.key!==PIPER_PREFERRED[lang]&&(quality[v.quality]??9)<(quality[current.quality]??9)
    if(better)voices[lang]={key,file,size,quality:v.quality}
  }
  try{localStorage.piperVoices=JSON.stringify(voices)}catch{}
  return voices
}
const piperVoiceFor=async lang=>(await piperCatalog())[lang]
async function loadPiper(say){
  if(piper)return piper
  const [ortUrl,phonemizer,wasm,data]=await Promise.all(["ort.webgpu.min.mjs","piper_phonemize.js","piper_phonemize.wasm","piper_phonemize.data"].map(n=>speechFile(n,say)))
  const runtime=await hfRuntimeUrls(say)
  const ort=await import(ortUrl)
  ort.env.wasm.wasmPaths={mjs:runtime["ort-wasm-simd-threaded.jsep.mjs"],wasm:runtime["ort-wasm-simd-threaded.jsep.wasm"]}
  ort.env.wasm.numThreads=1
  if(!window.createPiperPhonemize)await new Promise((resolve,reject)=>{
    const script=document.createElement("script")
    script.src=phonemizer;script.onload=resolve;script.onerror=()=>reject(Error("The phonemizer did not load."))
    document.head.append(script)
  })
  piper={ort,wasm,data,sessions:new Map()}
  return piper
}
async function piperVoice(lang,say){
  const voice=await piperVoiceFor(lang)
  assertPack(voice,`No natural voice for ${languages[lang]}.`)
  const engine=await loadPiper(say)
  if(engine.sessions.has(voice.key))return engine.sessions.get(voice.key)
  let model=await modelStore("get","piper/"+voice.key+"/model"), config=await modelStore("get","piper/"+voice.key+"/config")
  if(!model||!config){
    const json=await downloadWithProgress(PIPER_VOICES+voice.file+".json",say)
    const onnx=await downloadWithProgress(PIPER_VOICES+voice.file,say,`the ${languages[lang]} voice`)
    config={key:"piper/"+voice.key+"/config",path:voice.file+".json",size:json.byteLength,data:json}
    model={key:"piper/"+voice.key+"/model",path:voice.file,size:onnx.byteLength,data:onnx}
    await modelStore("put",config);await modelStore("put",model)
  }
  say("Starting the voice…")
  const session={config:JSON.parse(decode(new Uint8Array(config.data))),
    run:await engine.ort.InferenceSession.create(new Uint8Array(model.data),{executionProviders:["wasm"]})}
  engine.sessions.set(voice.key,session)
  return session
}
// espeak-ng turns text into phoneme ids, one list per sentence.
async function phonemeIds(text,espeakVoice){
  const lines=[]
  const module=await createPiperPhonemize({print:line=>lines.push(line),printErr:()=>{},
    locateFile:url=>url.endsWith(".wasm")?piper.wasm:url.endsWith(".data")?piper.data:url})
  module.callMain(["-l",espeakVoice,"--input",JSON.stringify([{text}]),"--espeak_data","/espeak-ng-data"])
  return lines.map(line=>JSON.parse(line).phoneme_ids).filter(ids=>ids?.length)
}
async function piperSynthesize(text,lang,say){
  const voice=await piperVoice(lang,say), {config,run}=voice, ort=piper.ort
  const pcm=[]
  for(const ids of await phonemeIds(text,config.espeak.voice)){
    const feeds={input:new ort.Tensor("int64",BigInt64Array.from(ids,BigInt),[1,ids.length]),
      input_lengths:new ort.Tensor("int64",BigInt64Array.from([BigInt(ids.length)]),[1]),
      scales:new ort.Tensor("float32",Float32Array.from([config.inference.noise_scale,config.inference.length_scale,config.inference.noise_w]),[3])}
    if(Object.keys(config.speaker_id_map||{}).length)feeds.sid=new ort.Tensor("int64",BigInt64Array.from([0n]),[1])
    pcm.push((await run.run(feeds)).output.data)
  }
  const out=new Float32Array(pcm.reduce((n,p)=>n+p.length,0))
  let offset=0
  for(const p of pcm){out.set(p,offset);offset+=p.length}
  return {samples:out,rate:config.audio.sample_rate}
}
async function piperSpeak(text,lang,say){
  const {samples,rate}=await piperSynthesize(text,lang,say)
  document.querySelector(".speech-notice")?.remove()
  const context=new AudioContext()
  const buffer=context.createBuffer(1,samples.length,rate)
  buffer.copyToChannel(samples,0)
  const source=context.createBufferSource()
  source.buffer=buffer
  source.connect(context.destination)
  source.onended=()=>context.close()
  source.start()
  playing=source
}

// ----- Listening -----
// Records until stopped (or 30 seconds), then returns 16 kHz mono samples for Whisper.
async function record(onStop){
  const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}})
  const context=new AudioContext(), source=context.createMediaStreamSource(stream)
  const processor=context.createScriptProcessor(4096,1,1), chunks=[]
  processor.onaudioprocess=event=>chunks.push(new Float32Array(event.inputBuffer.getChannelData(0)))
  source.connect(processor);processor.connect(context.destination)
  const timer=setTimeout(()=>recording?.stop(),30000)
  return new Promise(resolve=>{
    recording={stop:async()=>{
      clearTimeout(timer);recording=null
      processor.disconnect();source.disconnect();stream.getTracks().forEach(t=>t.stop())
      const rate=context.sampleRate;await context.close()
      const length=chunks.reduce((n,c)=>n+c.length,0)
      if(!length)return resolve(new Float32Array(0))
      const offline=new OfflineAudioContext(1,Math.ceil(length*16000/rate),16000)
      const buffer=offline.createBuffer(1,length,rate)
      let offset=0
      for(const c of chunks){buffer.copyToChannel(c,0,offset);offset+=c.length}
      const player=offline.createBufferSource()
      player.buffer=buffer;player.connect(offline.destination);player.start()
      onStop?.()
      resolve((await offline.startRendering()).getChannelData(0))
    }}
  })
}
async function whisperTranscribe(samples,lang,say){
  const pipe=await hfPipe(WHISPER[whisperSize()].model,say,"automatic-speech-recognition")
  say("Recognizing…")
  const options={task:"transcribe"}
  if(WHISPER_LANGS.has(lang))options.language=lang
  return ((await pipe(samples,options)).text||"").trim()
}
// Starts listening, or stops when already listening. Calls done(text,partial) as words arrive:
// partial results replace each other until done(text) finishes the phrase. Resolves when the
// session ends. continuous: keep listening across pauses until a tap or a silence (translator).
// Ends listening, as a tap on the microphone does. Words already on their way are still added.
// Returns whether anything was listening.
function stopListening(){
  if(recording){recording.stop();return true}
  if(!speechSession||speechSession.stopping)return false
  const session=speechSession
  session.stopping=true
  androidSpeech?.stopListening()
  unmarkMics()
  // The phone ends the session within 2 s; this is for a phone that never answers.
  setTimeout(()=>endCall(session.id,{state:"stopped"}),4000)
  return true
}
async function listen(lang,button,done,say,continuous=false){
  lang=baseLang(lang)
  if(recording){recording.stop();return}
  if(button.classList.contains("busy"))return
  // The voice would be heard by the microphone: speaking stops first.
  stopSpeaking()
  if(androidSpeech){
    if(stopListening()){
      if(continuous)say?.("")
      return
    }
    // The phone runs the whole session, restarting its recognizer between phrases, and sends the
    // words as "partial" (the phrase so far, replaced by the next one) and "final" (a finished phrase).
    const session=speechSession={stopping:false}
    button.classList.add("listening")
    if(continuous)say?.("Listening… tap the microphone again to stop.")
    let any=false
    const log=[]
    const call=androidCall("listen",lang||"",data=>{
      if(data.state==="partial"&&data.text)done(data.text,true)
      else if(data.state==="final"&&data.text){any=true;done(data.text)}
      if(data.state!=="partial"&&data.state!=="listening"&&data.state!=="final")log.push(data.state)
      else if(data.state==="final"&&log.at(-1)!=="words")log.push("words")
    },continuous)
    session.id=call.id
    const result=await call
    try{localStorage.speechLog=`${new Date().toLocaleString()} · ${lang||"default"} · ${log.join(", ")||"no answer"}`}catch{}
    // A newer session may already be running; leave its button and status alone.
    if(speechSession===session){
      speechSession=null
      unmarkMics()
      if(continuous)say?.("")
    }
    if(any){if(lang&&await androidOffline(lang)==="available")androidTypingReminder(lang);return}
    if(session.stopping||result.state==="stopped")return
    if(result.state==="permission")speechNotice("LexiCache needs microphone access for voice input. Allow it in Android settings.")
    else if(result.state==="language"||result.state==="network"){
      // Offer a download only when the phone actually has one for this language.
      const downloadable=lang&&await androidOffline(lang)==="available"
      speechNotice(result.state==="network"?`Voice typing needs the internet${downloadable?` until ${languages[lang]} is downloaded`:""}.`:
        `${languages[lang]} voice typing is not available on this phone.`,downloadable?"Download":"",()=>androidSpeech.downloadOffline(lang))
    }
    else if(result.state==="nomatch"||result.state==="end")speechNotice(`Did not catch that${lang?` in ${languages[lang]}`:""}. Speak after the tone and try again.`)
    else speechNotice("Could not hear that. Try again.")
    return
  }
  if(!DESKTOP)return
  try{
    button.classList.add("listening")
    say?.("Listening… tap the microphone again to stop.")
    const samples=await record(()=>button.classList.remove("listening"))
    button.classList.add("busy")
    if(samples.length<1600)return say?.("")
    const text=await whisperTranscribe(samples,lang,say||(()=>{}))
    say?.("")
    if(text)done(text);else speechNotice("Could not hear that. Try again.")
  }catch(error){
    speechNotice(error.name==="NotAllowedError"?"Microphone access was refused.":error.name==="NotFoundError"?"No microphone was found.":"Could not listen. "+error.message)
    say?.("")
  }finally{button.classList.remove("listening","busy")}
}

// ----- Settings -----
function speechPanel(){
  if(!canSpeak()&&!canListen())return ""
  if(androidSpeech){
    return `<section class="speech-panel"><h2>Speech</h2>
      <p>Listening and voice input use your phone's own voices and speech recognition. Download each language you use so both work offline.</p>
      <div id="speech-status">${codes.map(c=>`<div class="row resource" data-speech-lang="${c}"><span>${escapeText(languages[c])}</span><small class="muted">Checking…</small></div>`).join("")}</div>
      <div class="row"><button data-speech-voices>Text-to-speech settings</button></div>
      ${localStorage.speechLog?`<small class="muted">Last voice input: ${escapeText(localStorage.speechLog)}</small>`:""}</section>`
  }
  if(!DESKTOP)return ""
  const engine=speechEngine(), size=whisperSize()
  return `<section class="speech-panel"><h2>Speech</h2>
    <label>Voice<select id="tts-engine"><option value="system" ${engine==="system"?"selected":""}>System voices</option>
      <option value="piper" ${engine==="piper"?"selected":""}>Natural voices (Piper, about 20–60 MB per language)</option></select></label>
    <label>Voice input<select id="stt-model">${Object.entries(WHISPER).map(([id,w])=>`<option value="${id}" ${id===size?"selected":""}>${w.label} (${w.size})</option>`).join("")}</select></label>
    <p class="muted">Natural voices and voice input download on first use and then work offline.</p>
    <div id="speech-downloads"></div>
    <small>Voices: <a href="https://github.com/rhasspy/piper" target="_blank" rel="noopener noreferrer">Piper ↗</a>, each voice under its own license, with espeak-ng (GPL-3.0) · Voice input: <a href="https://github.com/openai/whisper" target="_blank" rel="noopener noreferrer">Whisper ↗</a> by OpenAI, MIT</small></section>`
}
async function fillSpeechPanel(){
  if(androidSpeech){
    for(const row of document.querySelectorAll("[data-speech-lang]")){
      const lang=row.dataset.speechLang, voice=androidSpeech.ttsStatus(lang), offline=await androidOffline(lang)
      if(!row.isConnected)return
      const voiceText=voice==="ready"?"Voice installed":voice==="starting"?"Voice starting":"No voice"
      const typing={installed:"Offline voice input installed",downloading:"Downloading voice input",available:"Voice input needs internet",online:"Voice input online only",unknown:""}[offline]||""
      row.innerHTML=`<span>${escapeText(languages[lang])}</span><small class="muted">${[voiceText,typing].filter(Boolean).join(" · ")}</small>
        <div class="row">${voice!=="ready"&&voice!=="starting"?'<button data-speech-voices>Install voice</button>':""}${offline==="available"?`<button data-speech-download="${lang}">Download voice input</button>`:""}</div>`
    }
    return
  }
  const box=document.querySelector("#speech-downloads")
  if(!box)return
  const files=await modelStore("getAll").catch(()=>[])
  const voices=new Map()
  let whisper=0
  for(const f of files){
    if(f.key.startsWith("piper/"))voices.set(f.key.split("/")[1],(voices.get(f.key.split("/")[1])||0)+f.size)
    if(f.key.includes("/Xenova/whisper-"))whisper+=f.size
  }
  box.innerHTML=[...[...voices].map(([key,size])=>`<div class="row resource"><span>${escapeText(languages[key.split("_")[0]])} voice · ${escapeText(key)} · ${(size/1e6).toFixed(0)} MB</span><button data-speech-remove="piper/${escapeText(key)}/">Remove</button></div>`),
    whisper?`<div class="row resource"><span>Voice input (Whisper) · ${(whisper/1e6).toFixed(0)} MB</span><button data-speech-remove="whisper">Remove</button></div>`:""].join("")
}

document.addEventListener("click",async event=>{
  const button=event.target.closest("button")
  if(!button)return
  const d=button.dataset
  if(d.speak!==undefined){event.stopPropagation();speak(d.speak,d.lang,button)}
  else if(d.speechVoices!==undefined)androidSpeech?.installVoices()
  else if(d.speechDownload)androidSpeech?.downloadOffline(d.speechDownload)
  else if(d.speechRemove){
    for(const f of await modelStore("getAll"))
      if(d.speechRemove==="whisper"?f.key.includes("/Xenova/whisper-"):f.key.startsWith(d.speechRemove))await modelStore("delete",f.key)
    if(d.speechRemove==="whisper")for(const key of [...hfPipes.keys()])if(key.includes("whisper"))hfPipes.delete(key)
    if(piper)piper.sessions.delete(d.speechRemove.split("/")[1])
    fillSpeechPanel()
  }
})
document.addEventListener("change",event=>{
  if(event.target.id==="tts-engine")localStorage.ttsEngine=event.target.value
  if(event.target.id==="stt-model")localStorage.sttModel=event.target.value
})
// Windows loads its voice list after the page starts.
window.speechSynthesis?.addEventListener?.("voiceschanged",()=>{})
