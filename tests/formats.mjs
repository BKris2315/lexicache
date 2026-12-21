import vm from "node:vm"
import fs from "node:fs"
import assert from "node:assert/strict"
import {gzipSync} from "node:zlib"
const context=vm.createContext({console,Uint8Array,TextDecoder,setTimeout,Blob,ReadableStream,TransformStream,WritableStream,Response,WebAssembly,DataView,ArrayBuffer,atob,Promise})
context.self=context
for(const name of ["vendor/fflate","vendor/sax","vendor/xz-decompress","resources","formats"]){
  vm.runInContext(fs.readFileSync("app/"+name+".js","utf8"),context)
}
vm.runInContext('const levels=["A1","A2","B1","B2","C1","C2"]',context)
vm.runInContext('const fold=t=>t.toLowerCase().normalize("NFD").replace(/\\p{M}/gu,"").trim()',context)
const {unpack,convertPack,validatedPack}=context

// FreeDict layouts as they come from download.freedict.org: TEI, dictd and HTML StarDict in .tar.xz.
const archiveFile=async(name,lang,target)=>{
  const files=await context.unpackArchive(new Uint8Array(fs.readFileSync("tests/fixtures/"+name)),name)
  assert.equal(files.length,1,name+" members")
  return validatedPack(await convertPack(files[0],{lang,target}))
}
const tei=await archiveFile("mini-src.tar.xz","fi","fr")
assert.deepEqual([...tei.entries.koira],["chien"])
const dictdPack=await archiveFile("mini-dictd.tar.xz","af","en")
assert.deepEqual([...dictdPack.entries.afstel],["fail","neglect","omit"])
assert.deepEqual([...dictdPack.entries.bedrog],["swindle","fraud","deceit"])
assert.ok(!dictdPack.entries["00databaseshort"])
const starPack=await archiveFile("mini-stardict.tar.xz","en","hu")
assert.deepEqual([...starPack.entries.dog],["kutya","eb"])
const teiText=new TextDecoder().decode((await context.unpackArchive(new Uint8Array(fs.readFileSync("tests/fixtures/mini-src.tar.xz")),"x.tar.xz"))[0].bytes)
assert.equal(context.teiLicense(teiText),"GNU General Public License ver. 2.0 and any later version")
assert.deepEqual([...context.entryTerms("<div><ol><li><div>1. house</div></li><li><div>home; dwelling</div></li></ol></div>","casa")],["house","home","dwelling"])
console.log("FreeDict archive checks passed")
async function read(name,text,lang="en",target="hu"){
  const [file]=unpack(Buffer.from(text),name)
  return validatedPack(await convertPack(file,{lang,target}))
}
const csv='source,translation\r\n"hello, friend","szia, barátom"\r\ndog,kutya\ndog,eb\n'
assert.equal((await read("pairs.csv",csv)).entries.dog.join(","),"kutya,eb")
assert.equal((await read("pairs.csv.gz",gzipSync(csv))).entries["hello, friend"][0],"szia, barátom")
assert.equal((await read("words.tsv","__proto__\tsafe\n")).entries["__proto__"][0],"safe")
assert.equal((await read("dict.tei",'<TEI><entry><form><orth>house</orth></form><sense><cit type="trans"><quote>ház</quote></cit></sense></entry></TEI>')).entries.house[0],"ház")
const tmx='<tmx><body><tu><tuv xml:lang="en-US"><seg>my <b>cat</b></seg></tuv><tuv xml:lang="hu"><seg>macskám</seg></tuv></tu></body></tmx>'
assert.equal((await read("test.tmx",tmx)).entries["my cat"][0],"macskám")
const dictionary={lang_code:"en",pos:"noun",word:"house",senses:[{glosses:["home"]}]}
assert.equal((await read("dict.jsonl",JSON.stringify(dictionary))).entries[0].senses[0],"home")
const zip=context.fflate.zipSync({"a.tsv":new Uint8Array(Buffer.from("dog\tkutya")),"ignored.exe":new Uint8Array([0])})
assert.equal((await read("archive.zip",zip)).entries.dog[0],"kutya")
await assert.rejects(read("broken.csv",'"missing,quote'))
await assert.rejects(read("bad.xml",'<!DOCTYPE TEI [<!ENTITY x "a">]><TEI/>'))
await assert.rejects(read("empty.tmx","<tmx/>"))
await assert.rejects(read("bad.json",'{"version":3}'))
for(const path of process.argv.slice(2)){
  const [lang,target]=path.includes("hun-eng")?["hu","en"]:path.includes("spa-eng")?["es","en"]:["en","hu"]
  const pack=await read(path,fs.readFileSync(path),lang,target)
  console.log(path,Object.keys(pack.entries).length,Buffer.byteLength(JSON.stringify(pack)))
}
console.log("Format checks passed")
const index=Buffer.alloc(12)
index.write("dog")
index.writeUInt32BE(5,8)
const star=context.fflate.zipSync({
 "sample.ifo":Buffer.from("StarDict's dict ifo file\nversion=2.4.2\nwordcount=1\nidxfilesize=12\nsametypesequence=m\n"),
 "sample.idx":index,"sample.dict.dz":gzipSync("kutya")
})
assert.equal((await read("star.zip",star)).entries.dog[0],"kutya")
const members=unpack(fs.readFileSync("dist/lexicache-packs.zip"),"lexicache-packs.zip")
// Every shipped JSON pack except the schema and the legacy fixture is importable from the ZIP.
const shipped=fs.readdirSync("app/packs").filter(f=>f.endsWith(".json")&&!f.endsWith(".schema.json")&&f!=="spanish.json")
assert.equal(members.length,shipped.length)
console.log("StarDict and LexiCache ZIP checks passed")

const sample=name=>read(name,fs.readFileSync("docs/examples/"+name))
const school=await sample("school-en-hu.json")
assert.deepEqual({...(await sample("school-en-hu.csv")).entries},{...school.entries})
const lesson=(await sample("grammar-de-a1.json")).lessons[0]
assert.equal(lesson.level,"A1")
const verbs=(await sample("verbs-es.json")).entries
assert.ok(verbs.find(e=>e.word==="hacer").forms["first-person preterite singular"].includes("hice"))
console.log("Contributor examples passed")
