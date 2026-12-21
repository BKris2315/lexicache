"use strict"
const upstream="https://raw.githubusercontent.com/freedict/fd-dictionaries/5bdceeac8d0dba3298c1bebe734f60d54dad30f7/"
const onlineCatalog=[
  ["spa-eng","es","en","0.3.1","GPL-2.0-or-later","1.6"],
  ["eng-hun","en","hu","0.2.1","GPL-2.0-or-later","23.4"],
  ["hun-eng","hu","en","0.4.1","GPL-2.0-only","26.2"]
].map(([pair,lang,target,version,license,size])=>({
  lang,target,license,size,source:"FreeDict "+version,name:pair+".tei",url:upstream+pair+"/"+pair+".tei"
}))
let pendingFiles=[], busy=false

function importPanel(){
  const options=code=>codes.map(c=>`<option value="${c}" ${c===code?"selected":""}>${languages[c]}</option>`).join("")
  return `<section class="import-panel">
    <h2>Import a file</h2>
    <p>Choose a LexiCache JSON pack, FreeDict or WikDict TEI, TMX, CSV, TSV or Kaikki JSONL. ZIP and gzip are supported, including plain-text StarDict ZIPs. Maximum input 32 MB, converted pack 10 MB.</p>
    <p><a download href="packs/PACKS.md">Format guide</a> · <a download href="packs/lexicache.schema.json">JSON Schema</a></p>
    <input id="import-file" aria-label="Import pack" type="file" accept=".json,.jsonl,.xml,.tei,.tmx,.csv,.tsv,.zip,.gz">
    <div id="import-options" hidden>
      <label id="member-label">Archive file<select id="member"></select></label>
      <div id="pair-options">
        <p>Choose the direction of the source file. CSV and TSV use the first column as the headword.</p>
        <div class="row"><label>From<select id="import-lang">${options("en")}</select></label>
        <label id="import-dest">To<select id="import-target">${options("es")}</select></label></div>
        <div id="credits"><label>Source or author<input id="credit" placeholder="Defaults to filename"></label>
          <label>License<input id="terms" placeholder="Unspecified"></label>
          <label>Source URL<input id="url" type="url" placeholder="https://…"></label></div>
        <p id="kaikki-note" hidden>Use an English-edition Kaikki extract. Only entries in the selected language are imported.</p>
      </div>
      <p>Installing replaces a previous import with the same filename.</p>
      <button class="primary" id="confirm-import">Install selected file</button>
    </div><p id="import-result" role="status"></p></section>`
}

function remotePanel(){
  return `<section><h2>Download from FreeDict</h2>
    <p>Optional community dictionaries from GitHub. Hungarian pairs also ship with LexiCache. Identical translations appear once.</p>
    ${onlineCatalog.map((item,i)=>{
      const installed=additions.findIndex(p=>p.name==="FreeDict · "+item.name)
      return `<div class="resource row"><div><strong>${languages[item.lang]} → ${languages[item.target]}</strong>
        <br><small>${packLink(item.url,item.source)} · ${item.license} · ${item.size} MB</small></div>
        ${installed<0?`<button class="primary" data-fetch="${i}">Download &amp; install</button>`:`<button data-export="${installed}">Save JSON</button>`}</div>`
    }).join("")}
    <p id="download-result" role="status"></p></section>`
}

function appearancePanel(){
  const mode=themeMode(), palette=document.documentElement.dataset.palette
  const modes={system:"System",light:"Light",dark:"Dark"}
  return `<section class="appearance"><h2>Appearance</h2>
    <p>Choose light or dark, or follow the system setting. The color applies to buttons, links and highlights.</p>
    <div class="row" role="group" aria-label="Theme mode">${Object.entries(modes).map(([id,label])=>
      `<button data-mode="${id}" aria-pressed="${mode===id}">${label}</button>`).join("")}</div>
    <div class="row" role="group" aria-label="Accent color">${Object.entries(palettes).map(([id,[label,color]])=>
      `<button data-accent="${id}" aria-pressed="${palette===id}"><span class="swatch" style="background:${color}"></span>${label}</button>`).join("")}</div>
  </section>`
}

function showSettings(){
  const installed=additions.map((p,i)=>`<div class="row resource"><span>${escapeText(p.name)} · ${p.kind}</span>
      <div class="row"><button data-export="${i}">Save JSON</button><button data-extra="${i}">Remove</button></div></div>`).join("")
  article.innerHTML=`<h2>Settings</h2>${appearancePanel()}<h2>Language packs</h2>
    <p role="status">${escapeText(message)}</p>
    <p>Translations and grammar are built in. Install extra material here or browse the bundled files for all four languages.</p>
    <button class="library-link" data-page="Packs">Browse offline packs →</button>
    ${importPanel()}${remotePanel()}
    <section><h2>Installed imports</h2>${installed||"<p>No extra translations or grammar packs installed.</p>"}
    <p>Manage definitions in <button class="pill" data-page="Packs">Packs</button></p></section>`
}

function importOptions(){
  const file=pendingFiles[Number($("#member").value)]
  const jsonl=/\.jsonl$/i.test(file.name)
  $("#pair-options").hidden=/\.json$/i.test(file.name)
  $("#import-dest").hidden=$("#credits").hidden=jsonl
  $("#kaikki-note").hidden=!jsonl
  $("#import-options").hidden=false
}

async function browseFile(file){
  const status=$("#import-result")
  const panel=$("#import-options")
  panel.hidden=true
  pendingFiles=[]
  try{
    assertPack(file.size<=MAX_INPUT,"This file exceeds 32 MB.")
    const files=unpack(new Uint8Array(await file.arrayBuffer()),file.name)
    if(!panel.isConnected)return
    pendingFiles=files
    const list=$("#member")
    list.replaceChildren(...files.map((f,i)=>new Option(f.name,String(i))))
    $("#member-label").hidden=files.length===1
    list.onchange=importOptions
    importOptions()
    status.textContent=""
  }catch(error){status.textContent=error.message}
}

async function downloadFile(item,status){
  const response=await fetch(item.url,{credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",signal:AbortSignal.timeout?.(180000)})
  assertPack(response.ok&&response.body,"Download failed. Check your connection.")
  const reader=response.body.getReader()
  const chunks=[]
  let total=0
  while(true){
    const {value,done}=await reader.read()
    if(done)break
    total+=value.length
    if(total>MAX_INPUT){await reader.cancel();throw Error("Download exceeds 32 MB.")}
    chunks.push(value)
    status.textContent="Downloaded "+(total/1e6).toFixed(1)+" MB…"
  }
  return {bytes:new Uint8Array(await new Blob(chunks).arrayBuffer()),name:item.name}
}

async function ingest(button){
  if(busy)return
  const remote=onlineCatalog[button.dataset.fetch]
  const status=$(remote?"#download-result":"#import-result")
  busy=button.disabled=true
  try{
    const options=remote||{
      lang:$("#import-lang").value,target:$("#import-target").value,
      source:$("#credit").value.trim(),license:$("#terms").value.trim(),url:$("#url").value.trim()
    }
    const selectedFile=remote?await downloadFile(remote,status):pendingFiles[Number($("#member").value)]
    status.textContent="Reading entries…"
    await tick()
    const result=await convertPack(selectedFile,options)
    const name=(remote?"FreeDict · ":"Import · ")+selectedFile.name
    await install(new Blob([JSON.stringify(result)]),name)
    if(message.startsWith("Could not"))throw Error(message)
    pendingFiles=[]
  }catch(error){
    status.textContent="Could not install. "+error.message+(remote?" You can also save the linked source and import it locally.":"")
    if(!status.isConnected){message=status.textContent;render()}
  }finally{busy=button.disabled=false}
}

function saveJson(pack){
  const {name,...data}=pack
  const text=JSON.stringify(data)
  if(window.LexiCacheAndroid){window.LexiCacheAndroid.savePack(text);return}
  const link=document.createElement("a")
  link.href=URL.createObjectURL(new Blob([text],{type:"application/json"}))
  link.download="lexicache-"+data.lang+"-"+(data.target||data.kind||"definitions")+".json"
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}

document.addEventListener("change",event=>{
  if(event.target.id==="import-file"&&event.target.files.length)browseFile(event.target.files[0])
})
document.addEventListener("click",event=>{
  const link=event.target.closest("a[download]")
  if(link&&window.LexiCacheAndroid){
    event.preventDefault()
    window.LexiCacheAndroid.saveAsset(link.getAttribute("href"))
    return
  }
  const b=event.target.closest("button")
  if(!b)return
  if(b.dataset.fetch!==undefined||b.id==="confirm-import")ingest(b)
  if(b.dataset.export!==undefined)saveJson(additions[b.dataset.export])
  if(b.dataset.definition!==undefined)saveJson({source:"English Wiktionary via Kaikki",license:"CC BY-SA 4.0",version:1,...packs[b.dataset.definition]})
})
