"use strict"
// Read-only import of Anki packages (.apkg, .colpkg). A package is a ZIP holding a SQLite
// collection: collection.anki21b (zstd-compressed, Anki 2.1.50+), collection.anki21 or
// collection.anki2. Only note text is read; media and scheduling are ignored.
const MAX_APKG=400_000_000

// Minimal SQLite reader: walks table and index b-trees, follows overflow pages, decodes records.
function sqliteReader(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  assertPack(new TextDecoder().decode(bytes.subarray(0,15))==="SQLite format 3","Not an Anki collection.")
  const pageSize=view.getUint16(16)===1?65536:view.getUint16(16)
  const usable=pageSize-bytes[20]
  const text=new TextDecoder()
  const pageAt=n=>(n-1)*pageSize
  function varint(pos){
    let value=0
    for(let i=0;i<9;i++){
      const b=bytes[pos+i]
      if(i===8){value=value*256+b;return [value,pos+9]}
      value=value*128+(b&127)
      if(b<128)return [value,pos+i+1]
    }
  }
  function payload(pos,size,isTable){
    const maxLocal=isTable?usable-35:Math.floor((usable-12)*64/255)-23
    if(size<=maxLocal)return bytes.subarray(pos,pos+size)
    const minLocal=Math.floor((usable-12)*32/255)-23
    let local=minLocal+(size-minLocal)%(usable-4)
    if(local>maxLocal)local=minLocal
    const out=new Uint8Array(size)
    out.set(bytes.subarray(pos,pos+local))
    let filled=local, next=view.getUint32(pos+local), guard=0
    while(filled<size&&next){
      assertPack(++guard<1e6&&pageAt(next)<bytes.length,"Damaged collection.")
      const start=pageAt(next), take=Math.min(usable-4,size-filled)
      out.set(bytes.subarray(start+4,start+4+take),filled)
      filled+=take
      next=view.getUint32(start)
    }
    return out
  }
  function record(data){
    const dv=new DataView(data.buffer,data.byteOffset,data.byteLength)
    const read=p=>{let v=0;for(let i=0;i<9;i++){const b=data[p+i];if(i===8)return [v*256+b,p+9];v=v*128+(b&127);if(b<128)return [v,p+i+1]}}
    let [headerSize,pos]=read(0)
    const types=[]
    while(pos<headerSize){const [t,n]=read(pos);types.push(t);pos=n}
    let at=headerSize
    return types.map(t=>{
      if(t===0)return null
      if(t===8)return 0
      if(t===9)return 1
      if(t>=1&&t<=6){
        // Big-endian two's complement. Anki ids are millisecond times, well within 2^53.
        const len=[0,1,2,3,4,6,8][t]
        let v=0
        for(let i=0;i<len;i++)v=v*256+data[at+i]
        if(data[at]&128)v-=2**(8*len)
        at+=len
        return v
      }
      if(t===7){const v=dv.getFloat64(at);at+=8;return v}
      const len=t>=13?(t-13)/2:(t-12)/2
      const chunk=data.subarray(at,at+len)
      at+=len
      return t%2?text.decode(chunk):chunk
    })
  }
  // Yields [rowid, columns] for a table b-tree, or [null, columns] for an index b-tree.
  function* walk(root){
    const stack=[root]
    let guard=0
    while(stack.length){
      const page=stack.pop()
      assertPack(++guard<5e6&&page>0&&pageAt(page)<bytes.length,"Damaged collection.")
      const base=pageAt(page), head=page===1?base+100:base
      const type=bytes[head], cells=view.getUint16(head+3)
      const interior=type===2||type===5
      const pointers=head+(interior?12:8)
      if(interior){
        const children=[]
        for(let i=0;i<cells;i++)children.push(view.getUint32(base+view.getUint16(pointers+2*i)))
        children.push(view.getUint32(head+8))
        // Index interior cells also hold a row; WITHOUT ROWID tables need it.
        if(type===2)for(let i=0;i<cells;i++){
          let p=base+view.getUint16(pointers+2*i)+4
          const [size,next]=varint(p)
          yield [null,record(payload(next,size,false))]
        }
        for(let i=children.length-1;i>=0;i--)stack.push(children[i])
      }else if(type===13||type===10){
        for(let i=0;i<cells;i++){
          let p=base+view.getUint16(pointers+2*i)
          const [size,afterSize]=varint(p)
          if(type===13){
            const [rowid,start]=varint(afterSize)
            yield [rowid,record(payload(start,size,true))]
          }else yield [null,record(payload(afterSize,size,false))]
        }
      }else throw Error("Unsupported collection page.")
    }
  }
  const schema=[...walk(1)].map(([,c])=>({type:c[0],name:c[1],root:c[3],sql:c[4]||""}))
  // Column names from CREATE TABLE, enough for Anki's own schema.
  function columns(sql){
    sql=sql.replace(/\/\*[\s\S]*?\*\//g," ").replace(/--[^\n]*/g," ")
    const body=sql.slice(sql.indexOf("(")+1,sql.lastIndexOf(")"))
    const parts=[], depth=[0]
    let current=""
    for(const ch of body){
      if(ch==="(")depth[0]++
      if(ch===")")depth[0]--
      if(ch===","&&!depth[0]){parts.push(current);current=""}else current+=ch
    }
    parts.push(current)
    return parts.map(p=>p.trim()).filter(p=>p&&!/^(primary|unique|check|foreign|constraint)\b/i.test(p))
      .map(p=>({name:p.split(/\s+/)[0].replace(/["`[\]]/g,""),alias:/^\S+\s+integer\b[^,]*\bprimary\s+key\b/i.test(p)}))
  }
  return {
    has:name=>schema.some(t=>t.type==="table"&&t.name===name),
    rows(name){
      const table=schema.find(t=>t.type==="table"&&t.name===name)
      assertPack(table,"Missing table "+name+".")
      const cols=columns(table.sql)
      const out=[]
      for(const [rowid,values] of walk(table.root)){
        const row={}
        cols.forEach((c,i)=>{row[c.name]=c.alias&&values[i]==null?rowid:values[i]})
        out.push(row)
      }
      return out
    }
  }
}

function readApkg(bytes){
  assertPack(bytes.length<=MAX_APKG,"Anki package exceeds 400 MB.")
  const files=fflate.unzipSync(bytes,{filter:f=>/^collection\.anki(2|21|21b)$/.test(f.name)})
  const name=["collection.anki21b","collection.anki21","collection.anki2"].find(n=>files[n])
  assertPack(name,"No Anki collection inside this file.")
  const data=name.endsWith("b")?fzstd.decompress(files[name]):files[name]
  const db=sqliteReader(data)
  let types=[], decks=[]
  if(db.has("notetypes")){
    const fields=db.rows("fields")
    types=db.rows("notetypes").map(t=>({id:t.id,name:t.name,
      fields:fields.filter(f=>f.ntid===t.id).sort((a,b)=>a.ord-b.ord).map(f=>f.name)}))
    decks=db.rows("decks").map(d=>String(d.name).replaceAll("\x1f","::"))
  }else{
    const col=db.rows("col")[0]
    types=Object.values(JSON.parse(col.models)).map(m=>({id:Number(m.id),name:m.name,fields:m.flds.map(f=>f.name)}))
    decks=Object.values(JSON.parse(col.decks)).map(d=>d.name)
  }
  const notes=db.rows("notes").map(n=>({type:Number(n.mid),fields:String(n.flds).split("\x1f")}))
  assertPack(notes.length,"This Anki file has no notes.")
  for(const t of types)t.count=notes.filter(n=>n.type===t.id).length
  types=types.filter(t=>t.count).sort((a,b)=>b.count-a.count)
  return {decks:decks.filter(d=>d!=="Default"),types,notes}
}

// Anki fields hold HTML. Keep readable text only: no markup, audio tags or hidden details.
function ankiText(html){
  const doc=new DOMParser().parseFromString(String(html).replace(/\[sound:[^\]]*\]/g,""),"text/html")
  for(const el of doc.querySelectorAll("details,script,style,img,audio,video"))el.remove()
  for(const br of doc.querySelectorAll("br"))br.replaceWith(" / ")
  for(const block of doc.querySelectorAll("div,p,li"))block.append(" ")
  return doc.body.textContent.replace(/\{\{c\d+::(.*?)(::.*?)?\}\}/g,"$1").replace(/\s+/g," ").replace(/^( \/ )+|( \/ )+$/g,"").trim()
}

// Field guesses for the card front and back.
function guessFields(fields,samples){
  const filled=fields.map((f,i)=>i).filter(i=>samples.some(s=>ankiText(s[i]||"")))
  const find=pattern=>filled.find(i=>pattern.test(fields[i]))
  const front=find(/^(word|front|expression|vocab|term|question|target|kanji|spanish word|german word)/i)??filled[0]??0
  const back=[/^(definition|meaning|translation|back|answer|gloss|english|source)/i].map(find).find(i=>i!==undefined&&i!==front)
    ??filled.find(i=>i!==front)??0
  return [front,back]
}
