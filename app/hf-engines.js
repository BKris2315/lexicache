"use strict"
// Larger offline engines for the desktop apps: Opus-MT, M2M100 and NLLB-200, run with
// Transformers.js. Nothing here loads on phones or in the browser version. The runtime is
// downloaded once from jsDelivr, checked against pinned SHA-256 hashes, stored on the device
// and loaded from there; models download from Hugging Face into the same on-device store.
const DESKTOP=location.protocol==="file:"||location.hostname==="folio.invalid"
const HF_RUNTIME="https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6/dist/"
const HF_FILES={
  "transformers.min.js":["13746ae88695b62e431fc5ebe3beb10a080d2081406047670639ce8c10a9ba25","text/javascript"],
  "ort-wasm-simd-threaded.jsep.mjs":["08fb86ec433c78bfb032c5d84a68b8e8e5a8d81268fa39e24314179a5767a5b9","text/javascript"],
  "ort-wasm-simd-threaded.jsep.wasm":["c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39","application/wasm"]
}
// FLORES-200 codes for NLLB.
const NLLB={en:"eng_Latn",hu:"hun_Latn",de:"deu_Latn",es:"spa_Latn",fr:"fra_Latn",it:"ita_Latn",pt:"por_Latn",nl:"nld_Latn",
  sv:"swe_Latn",fi:"fin_Latn",pl:"pol_Latn",cs:"ces_Latn",sk:"slk_Latn",sl:"slv_Latn",hr:"hrv_Latn",sr:"srp_Cyrl",bg:"bul_Cyrl",
  ro:"ron_Latn",ru:"rus_Cyrl",uk:"ukr_Cyrl",el:"ell_Grek",tr:"tur_Latn",ja:"jpn_Jpan",zh:"zho_Hans",ko:"kor_Hang",ar:"arb_Arab",
  he:"heb_Hebr",hi:"hin_Deva",vi:"vie_Latn",id:"ind_Latn",th:"tha_Thai",da:"dan_Latn",nb:"nob_Latn",et:"est_Latn",lv:"lvs_Latn",
  lt:"lit_Latn",ca:"cat_Latn",eu:"eus_Latn",gl:"glg_Latn",fa:"pes_Arab",ur:"urd_Arab",bn:"ben_Beng",ms:"zsm_Latn",sw:"swh_Latn"}
const M2M100=["af","am","ar","ast","az","ba","be","bg","bn","br","bs","ca","ceb","cs","cy","da","de","el","en","es","et","fa","ff","fi","fr","fy","ga","gd","gl","gu","ha","he","hi","hr","ht","hu","hy","id","ig","ilo","is","it","ja","jv","ka","kk","km","kn","ko","lb","lg","ln","lo","lt","lv","mg","mk","ml","mn","mr","ms","my","ne","nl","no","ns","oc","or","pa","pl","ps","pt","ro","ru","sd","si","sk","sl","so","sq","sr","ss","su","sv","sw","ta","th","tl","tn","tr","uk","ur","uz","vi","wo","xh","yi","yo","zh","zu"]
const ENGINES={
  bergamot:{label:"Firefox Translations (Mozilla)",note:"About 36 MB per direction · MPL-2.0 · fastest"},
  opus:{label:"Opus-MT (Helsinki-NLP)",note:"About 100–200 MB per direction · Apache-2.0 / CC BY 4.0 · many direct pairs",
    langs:()=>Object.keys(NLLB)},
  m2m100:{label:"M2M100 418M (Meta)",note:"About 600 MB once · MIT · 100 languages, any to any",langs:()=>M2M100},
  nllb:{label:"NLLB-200 distilled 600M (Meta)",note:"About 900 MB once · CC BY-NC 4.0, noncommercial · 200 languages",langs:()=>Object.keys(NLLB)}
}
let hfLib=null, hfPipes=new Map(), hfStoreFailed=false

// Transformers.js asks this object for model files before downloading them.
const hfCache={
  async match(request){
    const url=typeof request==="string"?request:request.url
    const hit=await modelStore("get","hf-model/"+url)
    return hit?new Response(hit.data,{headers:{"content-type":hit.type||"application/octet-stream"}}):undefined
  },
  async put(request,response){
    const url=typeof request==="string"?request:request.url
    const data=await response.arrayBuffer()
    // Transformers.js ignores a failed store, so remember it and tell the user afterwards.
    try{await modelStore("put",{key:"hf-model/"+url,path:url,size:data.byteLength,type:response.headers.get("content-type"),data})}
    catch(error){hfStoreFailed=true;throw error}
  }
}
async function sha256(buffer){
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256",buffer))].map(b=>b.toString(16).padStart(2,"0")).join("")
}
let hfUrls=null
// The runtime files as blob URLs; Piper voices (speech.js) share the ONNX runtime files.
async function hfRuntimeUrls(say){
  if(hfUrls)return hfUrls
  const urls={}
  for(const [name,[hash,type]] of Object.entries(HF_FILES)){
    let stored=await modelStore("get","hf-runtime/"+name)
    if(!stored){
      say(`Downloading the Transformers.js runtime: ${name}…`)
      const data=(await fetch(HF_RUNTIME+name,{credentials:"omit"}).then(r=>{if(!r.ok)throw Error("Download failed ("+r.status+").");return r.arrayBuffer()}))
      assertPack(await sha256(data)===hash,"The downloaded runtime does not match its expected checksum.")
      stored={key:"hf-runtime/"+name,path:name,size:data.byteLength,data}
      await modelStore("put",stored)
    }
    urls[name]=URL.createObjectURL(new Blob([stored.data],{type}))
  }
  return hfUrls=urls
}
async function loadRuntime(say){
  if(hfLib)return hfLib
  const urls=await hfRuntimeUrls(say)
  hfLib=await import(urls["transformers.min.js"])
  Object.assign(hfLib.env,{allowLocalModels:false,useBrowserCache:false,useCustomCache:true,customCache:hfCache})
  hfLib.env.backends.onnx.wasm.wasmPaths={mjs:urls["ort-wasm-simd-threaded.jsep.mjs"],wasm:urls["ort-wasm-simd-threaded.jsep.wasm"]}
  hfLib.env.backends.onnx.wasm.numThreads=1
  return hfLib
}
async function hfPipe(model,say,task="translation"){
  if(hfPipes.has(model))return hfPipes.get(model)
  const lib=await loadRuntime(say)
  const files=new Map()
  const pipe=await lib.pipeline(task,model,{dtype:"q8",progress_callback(p){
    if(p.status==="progress"&&p.file){files.set(p.file,[p.loaded||0,p.total||0])
      const [n,t]=[...files.values()].reduce((a,[l,s])=>[a[0]+l,a[1]+s],[0,0])
      say(`Downloading ${model.split("/")[1]}: ${(n/1e6).toFixed(0)} of ${(t/1e6).toFixed(0)} MB…`)}
  }})
  hfPipes.set(model,pipe)
  return pipe
}
const opusExists=async(from,to)=>fetch(`https://huggingface.co/Xenova/opus-mt-${from}-${to}/resolve/main/config.json`,{method:"HEAD",credentials:"omit"}).then(r=>r.ok).catch(()=>false)
async function hfTranslate(engine,from,to,texts,say){
  say("Starting the engine…")
  if(engine==="opus"){
    const direct=await opusExists(from,to)
    const steps=direct?[[from,to]]:(from!=="en"&&to!=="en"&&await opusExists(from,"en")&&await opusExists("en",to))?[[from,"en"],["en",to]]:null
    assertPack(steps,"Opus-MT has no model for this pair.")
    let out=texts
    for(const [a,b] of steps){
      const pipe=await hfPipe(`Xenova/opus-mt-${a}-${b}`,say)
      say("Translating…")
      out=(await pipe(out)).map(r=>r.translation_text)
    }
    return out
  }
  const model=engine==="nllb"?"Xenova/nllb-200-distilled-600M":"Xenova/m2m100_418M"
  const code=c=>engine==="nllb"?NLLB[c]:c
  assertPack(code(from)&&code(to)&&(engine!=="m2m100"||M2M100.includes(from)&&M2M100.includes(to)),"This engine does not support this pair.")
  const pipe=await hfPipe(model,say)
  say("Translating…")
  const out=[]
  for(const text of texts)out.push((await pipe(text,{src_lang:code(from),tgt_lang:code(to)}))[0].translation_text)
  return out
}
async function removeEngine(engine){
  const prefix=engine==="opus"?"hf-model/https://huggingface.co/Xenova/opus-mt-":engine==="nllb"?"hf-model/https://huggingface.co/Xenova/nllb":"hf-model/https://huggingface.co/Xenova/m2m100"
  for(const f of await modelStore("getAll"))if(f.key.startsWith(prefix))await modelStore("delete",f.key)
  for(const key of [...hfPipes.keys()])if(engine==="opus"?key.includes("opus-mt"):key.includes(engine==="nllb"?"nllb":"m2m100"))hfPipes.delete(key)
}
