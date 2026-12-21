"use strict"
// Common adapters. No archive member is written to the filesystem.
const MAX_INPUT=32_000_000, MAX_PACK=10_000_000, MAX_ARCHIVE=160_000_000
const supported=/\.(?:json|jsonl|tsv|csv|tei|tmx|xml)$/i
// StarDict (.ifo/.idx/.dict) and dictd (.index/.dict) members are paired after unpacking.
const starMember=/\.(?:ifo|idx(?:\.gz)?|dict(?:\.dz)?|index)$/i
const tarArchive=/\.(?:tar|tar\.xz|txz|tar\.gz|tgz)$/i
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
  return pairMembers(files)
}

// Offer each readable file once: StarDict as its .ifo, dictd as its .index.
function pairMembers(files){
  const choices=files.filter(f=>!starMember.test(f.name)&&supported.test(f.name)&&!/\.schema\.json$/i.test(f.name))
  const find=(base,...exts)=>exts.map(ext=>files.find(f=>f.name===base+ext)).find(Boolean)
  for(const meta of files.filter(f=>/\.ifo$/i.test(f.name))){
    const base=meta.name.slice(0,-4)
    const index=find(base,".idx",".idx.gz"), data=find(base,".dict",".dict.dz")
    if(index&&data)choices.push({...meta,kind:"stardict",index,data})
  }
  for(const meta of files.filter(f=>/\.index$/i.test(f.name))){
    const base=meta.name.slice(0,-6)
    const data=find(base,".dict.dz",".dict")
    if(data&&!files.some(f=>f.name===base+".ifo"))choices.push({...meta,kind:"dictd",data})
  }
  assertPack(choices.length,"No supported files found. StarDict needs .ifo, .idx and .dict files; dictd needs .index and .dict files.")
  return choices
}

// .tar, .tar.xz and .tar.gz, as FreeDict publishes them. Decompression runs in memory.
async function unpackArchive(bytes,filename){
  if(!tarArchive.test(filename))return unpack(bytes,filename)
  let data=bytes
  if(/\.(?:tar\.xz|txz)$/i.test(filename))data=await unxz(bytes)
  else if(/\.(?:tar\.gz|tgz)$/i.test(filename))data=fflate.gunzipSync(bytes)
  return pairMembers(untar(data))
}
async function unxz(bytes){
  const xz=self["xz-decompress"]
  assertPack(xz,"XZ support is unavailable.")
  const reader=new xz.XzReadableStream(new Blob([bytes]).stream()).getReader()
  const chunks=[]
  let total=0
  while(true){
    const {value,done}=await reader.read()
    if(done)break
    total+=value.length
    if(total>MAX_ARCHIVE){await reader.cancel();throw Error("The archive unpacks to more than 160 MB.")}
    chunks.push(value)
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer())
}
function untar(data){
  const files=[], text=new TextDecoder()
  const field=(at,len)=>text.decode(data.subarray(at,at+len)).replace(/\0.*$/s,"")
  let pos=0, longName=null
  while(pos+512<=data.length){
    if(data.subarray(pos,pos+512).every(b=>b===0))break
    const size=parseInt(field(pos+124,12).trim()||"0",8)
    const type=String.fromCharCode(data[pos+156]||48)
    const prefix=field(pos+345,155)
    let name=longName||(prefix?prefix+"/":"")+field(pos,100)
    longName=null
    const body=data.subarray(pos+512,pos+512+size)
    assertPack(Number.isFinite(size)&&pos+512+size<=data.length,"Damaged tar archive.")
    if(type==="L")longName=text.decode(body).replace(/\0.*$/s,"")
    else if(type==="x"){
      const path=text.decode(body).match(/\d+ path=([^\n]*)\n/)
      if(path)longName=path[1]
    }else if((type==="0"||type==="\0")&&(supported.test(name)||starMember.test(name)))files.push({name,bytes:body})
    pos+=512+Math.ceil(size/512)*512
  }
  return files
}

// Dictionary entries written as HTML or plain text become lists of terms. The headword
// line and pronunciation are dropped; numbered and comma-separated senses become terms.
const ENTITIES={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "}
function entryTerms(body,headword){
  let text=String(body)
  if(/<[a-z][^>]*>/i.test(text)){
    text=text.replace(/<(br|\/?(div|p|li|ol|ul|tr|dd|dt|h\d))\b[^>]*>/gi,"\n").replace(/<[^>]+>/g,"")
      .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi,(m,c)=>c[0]==="#"?String.fromCodePoint(parseInt(c.slice(c[1]==="x"?2:1),c[1]==="x"?16:10)):ENTITIES[c.toLowerCase()]??m)
  }
  const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean)
  if(lines.length>1&&fold(lines[0]).startsWith(fold(headword)))lines.shift()
  const terms=[]
  for(let line of lines){
    if(/^(notes?|synonyms?|antonyms?|see( also)?|usage|example|cf\.?)\b\s*:?/i.test(line))continue
    line=line.replace(/^\(?\d+[.)]\s*/,"").replace(/\/[^/]{1,60}\//g,"").replace(/<[^>]*>/g,"").trim()
    for(const part of line.split(/\s*[;,]\s*/)){
      const term=part.replace(/^[-–•*]\s*/,"").trim()
      if(term&&term.length<=80&&fold(term)!==fold(headword)&&!terms.includes(term))terms.push(term)
    }
  }
  return terms
}

// dictd: an .index of "word, base64 offset, base64 length" lines and a .dict(.dz) data file.
function dictd(file,add){
  const B64="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
  const number=s=>{let v=0;for(const c of s){const d=B64.indexOf(c);assertPack(d>=0,"Invalid dictd index.");v=v*64+d}return v}
  const data=/\.dz$/i.test(file.data.name)?fflate.gunzipSync(file.data.bytes):file.data.bytes
  let entries=0, headed=0, plain=0
  for(const line of decode(file.bytes).split(/\r?\n/)){
    const [word,offset,length]=line.split("\t")
    if(!word||length===undefined||word.startsWith("00database")||word.startsWith("00-database"))continue
    const start=number(offset), size=number(length)
    assertPack(start+size<=data.length,"This dictd index does not match its data file.")
    const body=decode(data.subarray(start,start+size))
    if(!/<[a-z]/i.test(body)){plain++;if(fold(body).startsWith(fold(word)))headed++}
    for(const term of entryTerms(body,word))add(word,term)
    entries++
  }
  // Plain-text dictd entries begin with their headword; if most do not, the files are mismatched.
  assertPack(plain<20||headed/plain>0.5,"This dictd index does not match its data file.")
  assertPack(entries,"No entries found in this dictd file.")
}

function starDict(meta,header,add){
  const read=file=>/\.(?:gz|dz)$/i.test(file.name)?unpack(file.bytes,"member.tsv.gz")[0].bytes:file.bytes
  const idx=read(meta.index), dict=read(meta.data)
  const info=Object.fromEntries(header.split(/\r?\n/).filter(line=>line.includes("="))
    .map(line=>[line.slice(0,line.indexOf("=")),line.slice(line.indexOf("=")+1)]))
  const kind=info.sametypesequence
  assertPack(["m","t","h","g","x"].includes(kind)&&(!info.idxoffsetbits||info.idxoffsetbits==="32"),
    "Only text or HTML StarDict with 32-bit offsets is supported.")
  assertPack(Number(info.idxfilesize)===idx.length,"StarDict index size mismatch.")
  const view=new DataView(idx.buffer,idx.byteOffset,idx.length)
  let pos=0, count=0, processed=0
  while(pos<idx.length){
    const end=idx.indexOf(0,pos)
    assertPack(end>pos&&end+9<=idx.length,"Invalid StarDict index.")
    const offset=view.getUint32(end+1),size=view.getUint32(end+5)
    processed+=size
    assertPack(processed<=MAX_INPUT&&offset+size<=dict.length,"Invalid StarDict entry size.")
    const word=decode(idx.subarray(pos,end)), body=decode(dict.subarray(offset,offset+size))
    // Plain text keeps the old behaviour (one translation per entry); HTML is split into terms.
    if(kind==="m"||kind==="t")add(word,body)
    else for(const term of entryTerms(body,word))add(word,term)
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
  if(file.kind==="dictd")dictd(file,add)
  else if(file.index)starDict(file,text,add)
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
  assertPack(p.version===1&&isLang(p.lang)&&p.source==="English Wiktionary via Kaikki"&&
    p.license==="CC BY-SA 4.0"&&Array.isArray(p.entries)&&p.entries.length&&p.entries.length<=5000,
    "Expected a supported LexiCache pack or Kaikki records matching the source language.")
  const entries=p.entries.map(({word,pos,senses,forms})=>{
    assertPack(isText(word)&&isText(pos)&&strings(senses)&&senses.length&&isRecord(forms)&&
      Object.values(forms).every(strings),"Invalid definition or forms.")
    return {word,pos,senses,forms}
  })
  return {version:1,lang:p.lang,source:p.source,license:p.license,entries}
}

// Downloads from free sources. Browsers allow only servers that permit cross-site requests;
// the Android and Windows hosts fetch on the app's behalf, and the Linux host lets local
// pages request any https URL. Every host accepts only the sources below.
const REMOTE_HOSTS=new Set(["freedict.org","download.freedict.org","raw.githubusercontent.com","github.com",
  "objects.githubusercontent.com","release-assets.githubusercontent.com","download.wikdict.com","kaikki.org",
  "storage.googleapis.com"])
// On shared hosts, only these paths: Mozilla's translation model registry.
const REMOTE_PATHS={"storage.googleapis.com":"/moz-fx-translations-data--303e-prod-translations-data/"}
const nativeHost=()=>!!window.LexiCacheAndroid||location.hostname==="folio.invalid"||location.protocol==="file:"
function remoteURL(url){
  if(window.LexiCacheAndroid)return "remote?url="+encodeURIComponent(url)
  if(location.hostname==="folio.invalid")return "https://lexicache-remote.invalid/?url="+encodeURIComponent(url)
  return url
}
function fetchRemote(url,progress,limit=MAX_ARCHIVE){
  let parsed
  try{parsed=new URL(url)}catch{throw Error("Invalid download address.")}
  assertPack(parsed.protocol==="https:"&&REMOTE_HOSTS.has(parsed.hostname)&&parsed.pathname.startsWith(REMOTE_PATHS[parsed.hostname]||"/"),
    "This source is not on LexiCache's download list.")
  return new Promise((resolve,reject)=>{
    const request=new XMLHttpRequest()
    request.open("GET",remoteURL(url))
    request.responseType="arraybuffer"
    request.timeout=900000
    request.onprogress=e=>{
      if(e.loaded>limit){request.abort();reject(Error("The download is larger than "+Math.round(limit/1e6)+" MB."))}
      else progress?.(e.loaded,e.lengthComputable?e.total:0)
    }
    request.onload=()=>request.status===200&&request.response?.byteLength?resolve(new Uint8Array(request.response)):
      reject(Error(request.status===403?"This source is not allowed.":"Download failed ("+(request.status||"no connection")+")."))
    const offline=()=>reject(Error(nativeHost()?"Download failed. Check your connection.":
      "This site does not allow direct downloads in the browser version. Use its download page and import the file."))
    request.onerror=offline
    request.ontimeout=offline
    request.send()
  })
}

// The license line of a FreeDict TEI header, e.g. "GNU General Public License ver. 2.0 and any later version".
function teiLicense(text){
  const header=text.slice(0,Math.max(0,text.indexOf("</teiHeader>")))
  const plain=s=>s.replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim()
  const licence=header.match(/<licence\b[^>]*>([\s\S]*?)<\/licence>/)
  const ref=header.match(/<availability\b[\s\S]*?<ref\b[^>]*>([\s\S]*?)<\/ref>/)
  const para=header.match(/<availability\b[^>]*>\s*<p>([\s\S]*?)<\/p>/)
  const found=plain((licence||ref||para||["",""])[1])
  return found?found.slice(0,140):"See the dictionary's COPYING file"
}
