"use strict"
// FreeDict publishes a machine-readable list of its ~350 dictionaries. LexiCache keeps a
// trimmed copy so the list also opens offline, and installs from the TEI source archives.
const FREEDICT_DB="https://freedict.org/freedict-database.json"
let freedict=null
try{freedict=JSON.parse(localStorage.freedictCatalog||"null")}catch{}
let freedictQuery=""
function freedictRows(db){
  return db.filter(e=>/^[a-z]{3}-[a-z]{3}$/.test(e.name||"")&&e.releases?.some(r=>r.platform==="src")).map(e=>{
    const [from,to]=e.name.split("-"), src=e.releases.find(r=>r.platform==="src")
    return {name:e.name,lang:toLang(from),target:toLang(to),headwords:Number(e.headwords)||0,edition:e.edition||"",
      url:src.URL,size:Number(src.size)||0,origin:e.sourceURL||""}
  }).filter(r=>isLang(r.lang)&&isLang(r.target)&&r.url.startsWith("https://download.freedict.org/"))
}
let pendingFiles=[], busy=false

function importPanel(){
  const options=code=>languageOptions(code)
  return `<section class="import-panel">
    <h2>Import a file</h2>
    <p>Choose a LexiCache JSON pack, FreeDict or WikDict TEI, TMX, CSV, TSV or Kaikki JSONL, or a FreeDict download as it comes (.src, .dictd or .stardict .tar.xz). ZIP, gzip and tar archives are supported, including StarDict and dictd dictionaries. Archives up to 160 MB unpacked, other files 32 MB, converted pack 10 MB.</p>
    <p><a download href="packs/PACKS.md">Format guide</a> · <a download href="packs/lexicache.schema.json">JSON Schema</a></p>
    <input id="import-file" aria-label="Import pack" type="file" accept=".json,.jsonl,.xml,.tei,.tmx,.csv,.tsv,.zip,.gz,.tar,.xz,.txz,.tgz">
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
  return `<section id="freedict"><h2>FreeDict dictionaries</h2>
    <p>About 350 free bilingual dictionaries in 50 languages, maintained by the FreeDict project. Each one downloads from freedict.org and installs offline. New languages appear in the From and To menus.</p>
    ${freedict?`<input id="freedict-search" class="search-box" placeholder="Filter by language, e.g. Finnish or fin-fra" value="${escapeText(freedictQuery)}">
      <small class="muted">${freedict.rows.length} dictionaries · list from ${escapeText(freedict.date)} · <button class="link" data-freedict-load>Refresh</button></small>
      <div id="freedict-list">${freedictList()}</div>`:
      '<button class="primary" data-freedict-load>Load the FreeDict list</button>'}
    <p id="download-result" role="status"></p>
    <p><a href="https://freedict.org/downloads/" target="_blank" rel="noopener noreferrer">All FreeDict downloads ↗</a></p></section>`
}
function freedictList(){
  const q=fold(freedictQuery)
  const rows=freedict.rows.map(r=>({...r,label:languages[r.lang]+" → "+languages[r.target]}))
    .filter(r=>!q||fold(r.label+" "+r.name+" "+r.lang+" "+r.target).includes(q))
    .sort((a,b)=>a.label.localeCompare(b.label))
  return rows.slice(0,60).map(r=>{
    const installed=additions.some(p=>p.name==="FreeDict · "+r.name)
    const folder=r.url.slice(0,r.url.lastIndexOf("/")+1)
    return `<div class="resource row"><div><strong>${escapeText(r.label)}</strong><br><small>${r.headwords.toLocaleString()} headwords · ${(r.size/1e6).toFixed(1)} MB download · ${escapeText(r.edition)} · <a href="${escapeText(folder)}" target="_blank" rel="noopener noreferrer">Files ↗</a></small></div>
      ${installed?'<span class="pill">Installed</span>':
        // The browser version reaches only FreeDict's GitHub mirror, which lacks the WikDict-based pairs.
        !nativeHost()&&/wikdict/i.test(r.origin)?'<span class="pill" title="Download the files, or use the desktop or Android app">In the app</span>':
        `<button class="primary" data-freedict="${escapeText(r.name)}">Install</button>`}</div>`
  }).join("")+(rows.length>60?`<p class="muted">Showing 60 of ${rows.length}. Type to narrow the list.</p>`:"")+(rows.length?"":'<p class="muted">No dictionary matches.</p>')
}
async function loadFreedict(status){
  status.textContent="Loading the FreeDict list…"
  const bytes=await fetchRemote(FREEDICT_DB,null,10_000_000)
  const rows=freedictRows(JSON.parse(decode(bytes)))
  assertPack(rows.length,"The FreeDict list is empty.")
  freedict={date:new Date().toISOString().slice(0,10),rows}
  try{localStorage.freedictCatalog=JSON.stringify(freedict)}catch{}
  render()
}
async function installFreedict(button){
  if(busy)return
  const row=freedict.rows.find(r=>r.name===button.dataset.freedict)
  const status=$("#download-result")
  busy=button.disabled=true
  try{
    let tei
    try{
      const bytes=await fetchRemote(row.url,(n,total)=>{status.textContent=`Downloading ${row.name}: ${(n/1e6).toFixed(1)}${total?" of "+(total/1e6).toFixed(1):""} MB…`})
      status.textContent="Unpacking…"
      await tick()
      tei=(await unpackArchive(bytes,row.name+".tar.xz")).find(f=>/\.tei$/i.test(f.name))
    }catch(error){
      // The browser version cannot reach download.freedict.org; FreeDict's own dictionaries are mirrored on GitHub.
      if(nativeHost())throw error
      status.textContent="Trying the FreeDict mirror on GitHub…"
      const bytes=await fetchRemote(`https://raw.githubusercontent.com/freedict/fd-dictionaries/master/${row.name}/${row.name}.tei`,
        n=>{status.textContent=`Downloading ${row.name}: ${(n/1e6).toFixed(1)} MB…`}).catch(()=>{throw error})
      tei={name:row.name+".tei",bytes}
    }
    assertPack(tei,"No TEI dictionary in this download.")
    status.textContent="Reading entries…"
    await tick()
    const result=await convertPack(tei,{lang:row.lang,target:row.target,source:`FreeDict ${row.name} ${row.edition}`,
      license:teiLicense(decode(tei.bytes.subarray(0,200000))),url:"https://freedict.org/downloads/"})
    await install(new Blob([JSON.stringify(result)]),"FreeDict · "+row.name)
    if(message.startsWith("Could not"))throw Error(message)
    status.textContent=`${languages[row.lang]} → ${languages[row.target]} installed.`
  }catch(error){
    status.textContent="Could not install. "+error.message
  }finally{busy=button.disabled=false}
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
  setTimeout(fillSpeechPanel)
  article.innerHTML=`<h2>Settings</h2>${appearancePanel()}${speechPanel()}<h2>Language packs</h2>
    <p role="status">${escapeText(message)}</p>
    <p>Translations and grammar are built in. Install extra material here or browse the bundled files for all four languages.</p>
    <button class="library-link" data-page="Packs">Packs: offline dictionaries and downloads →</button>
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
    assertPack(file.size<=(tarArchive.test(file.name)?MAX_ARCHIVE:MAX_INPUT),"This file is too large.")
    status.textContent=tarArchive.test(file.name)?"Unpacking…":""
    const files=await unpackArchive(new Uint8Array(await file.arrayBuffer()),file.name)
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

async function ingest(button){
  if(busy)return
  const status=$("#import-result")
  busy=button.disabled=true
  try{
    const options={
      lang:$("#import-lang").value,target:$("#import-target").value,
      source:$("#credit").value.trim(),license:$("#terms").value.trim(),url:$("#url").value.trim()
    }
    const selectedFile=pendingFiles[Number($("#member").value)]
    status.textContent="Reading entries…"
    await tick()
    const result=await convertPack(selectedFile,options)
    const name="Import · "+selectedFile.name
    await install(new Blob([JSON.stringify(result)]),name)
    if(message.startsWith("Could not"))throw Error(message)
    pendingFiles=[]
  }catch(error){
    status.textContent="Could not install. "+error.message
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
document.addEventListener("input",event=>{
  if(event.target.id==="freedict-search"){freedictQuery=event.target.value;$("#freedict-list").innerHTML=freedictList()}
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
  if(b.id==="confirm-import")ingest(b)
  if(b.dataset.freedictLoad!==undefined){
    const status=$("#download-result")
    loadFreedict(status).catch(error=>{status.textContent="Could not load the list. "+error.message})
  }
  if(b.dataset.freedict)installFreedict(b)
  if(b.dataset.export!==undefined)saveJson(additions[b.dataset.export])
  if(b.dataset.definition!==undefined)saveJson({source:"English Wiktionary via Kaikki",license:"CC BY-SA 4.0",version:1,...packs[b.dataset.definition]})
})
