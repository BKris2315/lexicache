"use strict"
// Common adapters. No archive member is written to the filesystem.
const MAX_INPUT=32_000_000, MAX_PACK=10_000_000
const supported=/\.(?:json|jsonl|tsv|csv|tei|tmx|xml)$/i
const starMember=/\.(?:ifo|idx(?:\.gz)?|dict(?:\.dz)?)$/i
const tick=()=>new Promise(resolve=>setTimeout(resolve,0))

function assertPack(condition,reason){
  if(!condition)throw Error(reason)
}

function decode(bytes){
  try{return new TextDecoder("utf-8",{fatal:true}).decode(bytes)}
  catch{throw Error("Expected UTF-8 text.")}
}

function unpack(bytes,filename){
  const files=[]
  let total=0, members=0
  function collect(name){
    const chunks=[]
    let length=0
    return (error,chunk,final)=>{
      if(error)throw error
      length+=chunk.length
      total+=chunk.length
      assertPack(length<=MAX_INPUT&&total<=80_000_000,"Archive exceeds the unpacked size limit.")
      chunks.push(chunk)
      if(final){
        const data=new Uint8Array(length)
        let offset=0
        for(const piece of chunks){data.set(piece,offset);offset+=piece.length}
        files.push({name,bytes:data})
      }
    }
  }
  let stream
  if(/\.gz$/i.test(filename)){
    const name=filename.slice(0,-3)
    assertPack(supported.test(name),"Name the compressed file with its original extension before .gz.")
    const receive=collect(name)
    stream=new fflate.Gunzip((data,final)=>receive(null,data,final))
  }else if(/\.zip$/i.test(filename)){
    stream=new fflate.Unzip(file=>{
      assertPack(++members<=128,"Maximum 128 archive members.")
      if((!supported.test(file.name)&&!starMember.test(file.name))||/\.schema\.json$/i.test(file.name)||file.name.startsWith("__MACOSX/"))return
      assertPack(!(file.originalSize>MAX_INPUT),"Archive member exceeds 32 MB.")
      file.ondata=collect(file.name)
      file.start()
    })
    stream.register(fflate.UnzipInflate)
  }else{
    assertPack(supported.test(filename),"Unsupported extension. See the format guide.")
    files.push({name:filename,bytes})
  }
  if(stream)for(let i=0;i<bytes.length;i+=4096)stream.push(bytes.subarray(i,i+4096),i+4096>=bytes.length)
  const choices=files.filter(f=>!starMember.test(f.name))
  for(const meta of files.filter(f=>/\.ifo$/i.test(f.name))){
    const base=meta.name.slice(0,-4)
    const find=ext=>files.find(f=>f.name===base+ext)
    const index=find(".idx")||find(".idx.gz")
    const data=find(".dict")||find(".dict.dz")
    if(index&&data)choices.push({...meta,index,data})
  }
  assertPack(choices.length,"No supported files found. StarDict ZIPs need matching .ifo, .idx and .dict files.")
  return choices
}

function starDict(meta,header,add){
  const read=file=>/\.(?:gz|dz)$/i.test(file.name)?unpack(file.bytes,"member.tsv.gz")[0].bytes:file.bytes
  const idx=read(meta.index), dict=read(meta.data)
  const info=Object.fromEntries(header.split(/\r?\n/).filter(line=>line.includes("="))
    .map(line=>[line.slice(0,line.indexOf("=")),line.slice(line.indexOf("=")+1)]))
  assertPack(info.sametypesequence==="m"&&(!info.idxoffsetbits||info.idxoffsetbits==="32"),
    "Only plain-text StarDict with 32-bit offsets and sametypesequence=m is supported.")
  assertPack(Number(info.idxfilesize)===idx.length,"StarDict index size mismatch.")
  const view=new DataView(idx.buffer,idx.byteOffset,idx.length)
  let pos=0, count=0, processed=0
  while(pos<idx.length){
    const end=idx.indexOf(0,pos)
    assertPack(end>pos&&end+9<=idx.length,"Invalid StarDict index.")
    const offset=view.getUint32(end+1),size=view.getUint32(end+5)
    processed+=size
    assertPack(processed<=MAX_INPUT&&offset+size<=dict.length,"Invalid StarDict entry size.")
    add(decode(idx.subarray(pos,end)),decode(dict.subarray(offset,offset+size)))
    count++
    pos=end+9
  }
  assertPack(count===Number(info.wordcount),"StarDict word count mismatch.")
}

function delimited(text,separator,add){
  let row=[],field="",quoted=false,closed=false,first=true
  function finish(){
    row.push(field.trim())
    field=""
    closed=false
  }
  for(let i=0;i<=text.length;i++){
    const c=text[i]??"\n"
    if(quoted){
      if(c!=='"')field+=c
      else if(text[i+1]==='"'){field+='"';i++}
      else {quoted=false;closed=true}
    }else if(c===separator)finish()
    else if(c==="\n"||c==="\r"){
      finish()
      if(row.some(Boolean)){
        const header=first&&/^(word|source|term)$/i.test(row[0])&&/^(translation|target)$/i.test(row[1])
        if(!header){
          assertPack(row.length>=2&&row[0]&&row.slice(1).some(Boolean),"Expected a headword and at least one translation per row.")
          for(const term of row.slice(1))if(term)add(row[0],term)
        }
        first=false
      }
      row=[]
    }else if(c==='"'&&!field&&!closed)quoted=true
    else{
      assertPack(!closed,"Unexpected text after closing quote.")
      field+=c
    }
  }
  assertPack(!quoted,"Missing closing quote.")
}

async function parseXML(text,lang,target,add){
  const parser=sax.parser(true,{strictEntities:true})
  const tags=[]
  let root,words=[],terms=[],active="",capture="",content=""
  parser.ondoctype=value=>assertPack(!value.includes("["),"XML entity declarations are unsupported.")
  parser.onopentag=node=>{
    const tag=node.name.split(":").pop().toLowerCase()
    tags.push(tag)
    assertPack(tags.length<80,"Too many nested XML elements.")
    if(tags.length===1){
      root=tag
      assertPack(root==="tei"||root==="tmx","Expected a TEI or TMX document.")
    }
    const attrs=node.attributes
    if(tag==="entry"||tag==="tu"){words=[];terms=[]}
    if(root==="tei"&&tag==="cit")active=attrs.type==="trans"?"trans":""
    if(root==="tmx"&&tag==="tuv")active=String(attrs["xml:lang"]||attrs.lang||"").toLowerCase().split(/[-_]/)[0]
    if((root==="tei"&&((tag==="orth"&&tags.at(-2)==="form"&&tags.at(-3)==="entry")||
        (tag==="quote"&&active==="trans")))||(root==="tmx"&&tag==="seg")){
      capture=tag
      content=""
    }
  }
  parser.ontext=parser.oncdata=value=>{if(capture)content+=value}
  parser.onclosetag=()=>{
    const tag=tags.pop()
    if(tag===capture){
      const value=content.replace(/\s+/g," ").trim()
      if(value){
        if(tag==="orth"||(tag==="seg"&&active===lang))words.push(value)
        if(tag==="quote"||(tag==="seg"&&active===target))terms.push(value)
      }
      capture=""
    }
    if(tag==="cit"||tag==="tuv")active=""
    if((root==="tei"&&tag==="entry")||(root==="tmx"&&tag==="tu")){
      for(const w of words)for(const t of terms)add(w,t)
    }
  }
  for(let i=0;i<text.length;i+=65536){
    parser.write(text.slice(i,i+65536))
    if(i%1048576===0)await tick()
  }
  parser.close()
}

function parseKaikki(text,lang){
  const entries=[]
  for(const line of text.split("\n")){
    if(!line.trim())continue
    const record=JSON.parse(line)
    if(record.lang_code!==lang)continue
    const senses=[...new Set((record.senses||[]).filter(s=>!s.form_of&&s.glosses?.length)
      .map(s=>s.glosses.at(-1)))].slice(0,12)
    if(!senses.length)continue
    const forms=Object.create(null)
    for(const {form,tags} of record.forms||[]){
      if(!tags?.length||tags.some(t=>["table-tags","inflection-template","class","romanization","canonical"].includes(t))||
         ["-","—","–","?"].includes(form))continue
      const values=forms[tags.join(" ")]??=[]
      if(!values.includes(form))values.push(form)
    }
    entries.push({word:record.word,pos:record.pos,senses,forms})
    assertPack(entries.length<=5000,"More than 5,000 definitions. Split this file first.")
  }
  return {version:1,lang,source:"English Wiktionary via Kaikki",license:"CC BY-SA 4.0",entries}
}

async function convertPack(file,options){
  const {name,bytes}=file
  const text=decode(bytes)
  if(/\.json$/i.test(name)){
    assertPack(bytes.length<=MAX_PACK,"JSON packs are limited to 10 MB.")
    return JSON.parse(text)
  }
  const {lang,target,license,source,url}=options
  if(/\.jsonl$/i.test(name))return parseKaikki(text,lang)
  assertPack(lang!==target,"Choose two different languages.")
  const entries=Object.create(null)
  const normalize=(s,code)=>code==="hu"?s.replace(/[ôûÔÛ]/g,c=>({"ô":"ő","û":"ű","Ô":"Ő","Û":"Ű"})[c]):s
  let count=0, processed=0
  function add(w,t){
    processed+=w.length+t.length
    assertPack(processed<=MAX_INPUT,"Too much expanded text.")
    assertPack(++count<=600000,"Too many translation pairs. Split the source file.")
    const word=normalize(w.trim().normalize("NFC"),lang)
    const term=normalize(t.trim().normalize("NFC"),target)
    const list=entries[word]??=new Set()
    list.add(term)
  }
  if(file.index)starDict(file,text,add)
  else if(/\.(tei|tmx|xml)$/i.test(name))await parseXML(text,lang,target,add)
  else delimited(text,/\.csv$/i.test(name)?",":"\t",add)
  assertPack(count,"No translations found for this pair.")
  for(const word of Object.keys(entries))entries[word]=[...entries[word]]
  return {version:2,kind:"translations",lang,target,source:source||name,url:url||null,
          license:license||"Unspecified · personal import",entries}
}

function validatedPack(p){
  if(p.version===2)return validateResource(p)
  const strings=a=>Array.isArray(a)&&a.every(isText)
  assertPack(p.version===1&&codes.includes(p.lang)&&p.source==="English Wiktionary via Kaikki"&&
    p.license==="CC BY-SA 4.0"&&Array.isArray(p.entries)&&p.entries.length&&p.entries.length<=5000,
    "Expected a supported LexiCache pack or Kaikki records matching the source language.")
  const entries=p.entries.map(({word,pos,senses,forms})=>{
    assertPack(isText(word)&&isText(pos)&&strings(senses)&&senses.length&&isRecord(forms)&&
      Object.values(forms).every(strings),"Invalid definition or forms.")
    return {word,pos,senses,forms}
  })
  return {version:1,lang:p.lang,source:p.source,license:p.license,entries}
}
