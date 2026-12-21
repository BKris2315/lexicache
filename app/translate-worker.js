"use strict"
// Runs the Bergamot engine off the page so the interface stays responsive. The setup mirrors
// Firefox's translations-engine.worker.js: aligned model memory, the same Marian config, and
// pivoting through English for pairs without a direct model.
importScripts("vendor/bergamot-translator.js")

const ALIGNMENT={model:256,lex:64,vocab:64,srcvocab:64,trgvocab:64}
const CONFIG=(()=>{
  const settings={"beam-size":"1",normalize:"1.0","word-penalty":"0","max-length-break":"128","mini-batch-words":"1024",
    workspace:"128","max-length-factor":"2.0","skip-cost":"true","cpu-threads":"0",quiet:"true","quiet-translation":"true",
    "gemm-precision":"int8shiftAlphaAll",alignment:"soft"}
  // Marian reads this as YAML and needs this exact indentation.
  return "\n"+Object.entries(settings).map(([k,v])=>`            ${k}: ${v}\n`).join("")+"            "
})()
let bergamot=null, service=null
const models=new Map()

function init(wasmBinary){
  return new Promise((resolve,reject)=>{
    bergamot=loadBergamot({INITIAL_MEMORY:41_943_040,wasmBinary,print(){},printErr(){},
      onAbort(){reject(new Error("The translation engine could not start."))},
      onRuntimeInitialized(){setTimeout(()=>{service=new bergamot.BlockingService({cacheSize:0});resolve()},0)}})
  })
}

function load(key,files,modelName){
  if(models.has(key))return
  const memory={}
  for(const [type,buffer] of Object.entries(files)){
    const aligned=new bergamot.AlignedMemory(buffer.byteLength,ALIGNMENT[type])
    aligned.getByteArrayView().set(new Uint8Array(buffer))
    memory[type]=aligned
  }
  const vocab=new bergamot.AlignedMemoryList()
  if(memory.vocab)vocab.push_back(memory.vocab)
  else{vocab.push_back(memory.srcvocab);vocab.push_back(memory.trgvocab)}
  const [from,to]=key.split("-")
  const gemm=modelName?.endsWith("intgemm8.bin")?"int8shiftAll":"int8shiftAlphaAll"
  models.set(key,new bergamot.TranslationModel(from,to,CONFIG.replace("int8shiftAlphaAll",gemm),memory.model,memory.lex??null,vocab,null))
}

function translate(keys,texts){
  const messages=new bergamot.VectorString(), options=new bergamot.VectorResponseOptions()
  let responses
  try{
    for(const text of texts){messages.push_back(text);options.push_back({qualityScores:false,alignment:false,html:false})}
    const [first,second]=keys.map(k=>models.get(k))
    responses=second?service.translateViaPivoting(first,second,messages,options):service.translate(first,messages,options)
    const out=[]
    for(let i=0;i<responses.size();i++)out.push(responses.get(i).getTranslatedText())
    return out
  }finally{messages.delete();options.delete();responses?.delete()}
}

self.onmessage=async({data})=>{
  const {id,type}=data
  try{
    let result=null
    if(type==="init")await init(data.wasm)
    else if(type==="load")load(data.key,data.files,data.modelName)
    else if(type==="translate")result=translate(data.keys,data.texts)
    else if(type==="unload"){models.get(data.key)?.delete();models.delete(data.key)}
    self.postMessage({id,result})
  }catch(error){self.postMessage({id,error:String(error?.message||error)})}
}
