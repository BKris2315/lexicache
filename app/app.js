"use strict"
const $ = selector => document.querySelector(selector)
// Mode is "system", "light" or "dark". Older versions stored only light or dark.
const darkQuery=matchMedia("(prefers-color-scheme: dark)")
// Swatch colors match each palette's light accent in style.css.
const palettes={green:["Green","#185947"],blue:["Blue","#1d4f91"],purple:["Purple","#5b3f8c"],rose:["Rose","#9a2f4f"],amber:["Amber","#8a5a12"],slate:["Slate","#37474f"]}
const themeMode=()=>["light","dark"].includes(localStorage.theme)?localStorage.theme:"system"
function applyTheme(){
  const root=document.documentElement
  const preference=themeMode()
  const mode=preference==="system"?(darkQuery.matches?"dark":"light"):preference
  root.dataset.theme=mode
  root.dataset.palette=Object.hasOwn(palettes,localStorage.palette)?localStorage.palette:"green"
  const dark=mode==="dark"
  // The Android host colors the system-bar area like the header.
  const [r,g,b]=getComputedStyle($("header")).backgroundColor.match(/\d+/g).map(Number)
  const hex="#"+[r,g,b].map(n=>n.toString(16).padStart(2,"0")).join("")
  $('meta[name="theme-color"]')?.setAttribute("content",hex)
  window.LexiCacheAndroid?.setBars(hex,dark)
  const button=$("#theme")
  button.setAttribute("aria-pressed",String(dark))
  button.title=dark?"Switch to light theme":"Switch to dark theme"
  button.innerHTML=dark?
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/></svg>':
    '<svg viewBox="0 0 24 24"><path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z"/></svg>'
}
applyTheme()
darkQuery.addEventListener("change",applyTheme)
$("#theme").onclick=()=>{
  localStorage.theme=document.documentElement.dataset.theme==="dark"?"light":"dark"
  applyTheme()
  if(page==="Settings")render()
}
// Names for any language code, e.g. languages.fi is "Finnish".
const languages=new Proxy({},{get:(_,code)=>typeof code==="string"?langName(code):undefined})
const icons = {
  Dictionary:"M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21",
  Grammar:"M4 19V5Q4 3 7 3H20V17H7Q2 17 5 21H20M9 8H16M9 12H14",
  Saved:"M6 3H18V21L12 17L6 21Z",
  Cards:"M8 3H20V17H8ZM4 7V21H16",
  Translate:"M3 5H12M7.5 3V5M5 9C6.5 11.5 8.5 13 11 14M10 5C9 9 6.5 12.5 3 14.5M13 21L17 11L21 21M14.3 18H19.7"
}
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[name]}"/></svg>`
const escapeText = text => String(text).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
const fold = text => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").trim()
const saved = new Set(JSON.parse(localStorage.folioSaved || "[]"))
let page="Dictionary", tab="Meanings", selected, matches=[], entries=[], packs=[], message=""
let grammarLang=localStorage.grammarLang || "es"
let level=localStorage.grammarLevel || "all"
// The grammar search; it stays when you switch language or source.
let grammarQuery=""
const input=$("input"), language=$("#source"), target=$("#target"), article=$("article")
// The From and To menus list the languages that have data installed.
function fillLanguageSelects(){
  for(const select of [language,target]){
    const value=select.value||localStorage[select===language?"source":"target"]||""
    const list=codes.map(c=>[c,languages[c]]).sort((a,b)=>a[1].localeCompare(b[1]))
    select.innerHTML='<option value="">All</option>'+list.map(([k,v])=>`<option value="${k}">${escapeText(v)}</option>`).join("")
    select.value=codes.includes(value)?value:""
  }
}
fillLanguageSelects()

language.value=localStorage.source||""
target.value=localStorage.target||""
function setPair(src,dst){
  localStorage.source=language.value=src
  localStorage.target=target.value=dst
  search()
}
$("#swap").onclick=()=>setPair(target.value,language.value)

let definedWords=new Set()
function indexEntries(){
  entries=[...starter,...packs.flatMap(pack=>pack.entries.map(entry=>({...entry,lang:pack.lang,pack:pack.name})))]
  definedWords=new Set(entries.map(e=>e.lang+"|"+e.word))
  for(const entry of entries){
    entry.key=JSON.stringify([entry.lang,entry.word,entry.pos])
    entry.terms=[entry.word,...Object.values(entry.forms).flat()].map(fold)
  }
}
function rank(entry,q,raw){
  if(raw && entry.word===raw) return -2
  if(raw && entry.word.toLowerCase()===raw.toLowerCase()) return -1
  if(!q) return entry===starter[0]?-1:entry.pack?1:0
  if(entry.terms[0]===q) return 0
  if(entry.terms.includes(q)) return 1
  if(entry.terms[0].startsWith(q)) return 2
  return entry.terms.some(term=>term.startsWith(q)) ? 3 : 4
}
function search(reset=true){
  const raw=input.value.trim()
  const q=fold(raw)
  const source=language.value, dest=target.value
  const base=entries.filter(e=>(!source||source===e.lang) && (page!=="Saved"||saved.has(e.key)))
  const extra=translationMatches(q,source,dest,page==="Saved")
  const known=page==="Saved"?new Set(base.map(e=>e.lang+"|"+e.word)):definedWords
  matches=base.concat(extra.filter(e=>!known.has(e.lang+"|"+e.word)))
    .map(e=>[e,rank(e,q,raw)]).filter(([,score])=>score<4)
    .filter(([e])=>!dest || (source===dest && e.lang===dest) ||
      (e.lang!==dest && (e.pos==="translation"||translatesTo(e.lang,e.word,dest))))
    .sort((a,b)=>a[1]-b[1]||a[0].word.localeCompare(b[0].word)).map(([e])=>e)
  if(!reset && selected && !matches.includes(selected)){
    const old=selected
    selected=matches.find(e=>e.key===old.key)
    if(!selected && old.pos==="translation"){
      selected=matches.find(e=>e.lang===old.lang && e.word===old.word)
    }
  }
  if(reset||!selected){
    selected=matches[0]
    tab="Meanings"
    $("aside").scrollLeft=0
    $("aside").scrollTop=0
  }
  render()
}
function render(){
  $("nav").innerHTML=Object.keys(icons).map(name=>`<button data-page="${name}" class="${name===page?"active":""}">${icon(name)}${name}</button>`).join("")
  // Packs is a page inside Settings, opened from there.
  $("#settings").classList.toggle("active",page==="Settings"||page==="Packs")
  $("#layout").classList.toggle("wide",["Packs","Settings","Translate"].includes(page))
  $("form").hidden=["Packs","Grammar","Settings","Cards","Translate"].includes(page)
  const aside=$("aside")
  if(page==="Settings")return showSettings()
  if(page==="Packs") return showPacks()
  if(page==="Cards") return showCards()
  if(page==="Translate") return showTranslate()
  $("#swap").disabled=language.value===target.value
  if(page==="Grammar"){
    const lang=grammarLang
    const withGrammar=[...new Set(grammarPacks.map(p=>p.lang))]
    aside.innerHTML='<h3>Pocket grammar</h3>'+withGrammar.map(id=>[id,languages[id]]).sort((a,b)=>a[1].localeCompare(b[1]))
      .map(([id,name])=>`<button class="${id===lang?"active":""}" data-lang="${id}">${escapeText(name)}</button>`).join("")
    // One source at a time, or all of them: the built-in guide and each lesson pack.
    // The LexiCache guide first, then the adapted textbooks.
    const packsHere=grammarPacks.filter(p=>p.lang===lang).sort((a,b)=>(grammarTitle(b)==="LexiCache guide")-(grammarTitle(a)==="LexiCache guide"))
    const sources=[["all","All sources"],...packsHere.map(p=>[grammarKey(p),grammarTitle(p)])]
    let source=(JSON.parse(localStorage.grammarSources||"{}"))[lang]||"all"
    if(!sources.some(([k])=>k===source))source="all"
    article.innerHTML=`<h2>${languages[lang]} grammar</h2>
      <p class="muted">Tap a topic to open it. Narrow the list by source or level, or search every topic.</p>
      <div class="row grammar-tools"><label class="grammar-source">Source<select id="grammar-source">${sources.map(([k,t])=>
        `<option value="${escapeText(k)}" ${k===source?"selected":""}>${escapeText(t)}</option>`).join("")}</select></label>
        <label class="grammar-search">Search<input id="grammar-search" type="search" value="${escapeText(grammarQuery).replaceAll('"',"&quot;")}"
          placeholder="Keyword, e.g. subjunctive" autocomplete="off" spellcheck="false" enterkeyhint="search"></label></div>
      <div id="grammar-results">${grammarResults(lang,source,grammarQuery)}</div>`
    return
  }
  aside.innerHTML=`<h3>${page==="Saved"?"Saved":input.value?"Results":"Word list"} · ${matches.length>100?"100+":matches.length}</h3>`+
    matches.slice(0,100).map((e,i)=>`<button data-index="${i}" class="${selected===e?"active":""}">${escapeText(e.word)}<small>${e.lang.toUpperCase()} · ${escapeText(e.pos)}</small></button>`).join("")+
    (matches.length>100?"<small>Showing 100. Type to narrow the list.</small>":"")
  if(!selected){
    if(!resourcesReady&&page==="Dictionary"){article.innerHTML="<p>Loading offline dictionaries…</p>";return}
    article.innerHTML=page==="Saved"&&!saved.size?"<h2>No saved words yet</h2><p>Choose Save on a dictionary entry to keep it here.</p>":
      `<h2>No local matches</h2><p>Try another spelling, select All, or add a dictionary.</p><button data-page="Packs" class="primary">Browse packs</button><p>${online(input.value.trim())}</p>`
    return
  }
  if(page==="Dictionary" && !packs.length && matches.length<20)
    aside.insertAdjacentHTML("beforeend",'<button class="library-link" data-page="Packs">Add definitions →</button>')
  const e=selected, isSaved=saved.has(e.key)
  lendForms(e)
  const formsTab=formsTitle(e)
  const tabs=["Meanings",...(Object.keys(e.forms).length?[formsTab]:[]),"Grammar"]
  const hits=Object.entries(e.forms).filter(([,words])=>words.some(w=>fold(w)===fold(input.value)))
  article.innerHTML=`
    <div class="${e.word==="andar"?"hero":""}">
      <div class="row"><h3>${languages[e.lang]}</h3>
      <div class="row entry-actions">${e.pos==="translation"&&!lookupTerms(e.lang,e.word).size?"":deckPicker(e)}
      <button id="save" class="save ${isSaved?"active":""}">${icon("Saved")}${isSaved?"Saved":"Save"}</button></div></div>
      <div class="row headword"><h1>${escapeText(e.word)}</h1>${speakButton(e.word,e.lang,"Listen to "+e.word)}</div>
      <div class="meta"><span class="pill">${escapeText(e.pos)}</span>${e.irregular?'<span class="pill">Irregular</span>':""}<span class="muted">${e.ipa||""}</span></div>
    </div>
    ${hits.length&&fold(e.word)!==fold(input.value)?`<p><mark>${escapeText(input.value)}</mark> · ${hits.map(([label,words])=>escapeText(formLabel(e,label,words))).join(" / ")}</p>`:""}
    <div class="tabs">${tabs.map(name=>`<button class="${name===tab?"active":""}" data-tab="${name}">${name}</button>`).join("")}</div>
    ${tab==="Meanings"?meanings(e):tab==="Grammar"?notes(e):formTable(e)}
    ${!packs.length?'<button class="library-link" data-page="Packs">Add definitions and forms →</button>':""}
    <footer>${e.pos==="translation"?online(e.word):e.pack?attribution(e):"LexiCache starter · Original content · "+online(e.word)}</footer>`
}
// Fade the strip's edges on phones only where more items are hidden.
function updateStripFade(){
  const strip=$("aside")
  const more=strip.scrollWidth-strip.clientWidth
  strip.style.setProperty("--fade-l",strip.scrollLeft>2?"28px":"0px")
  strip.style.setProperty("--fade-r",more>2&&strip.scrollLeft<more-2?"28px":"0px")
}
$("aside").addEventListener("scroll",updateStripFade,{passive:true})
addEventListener("resize",updateStripFade)
new MutationObserver(()=>requestAnimationFrame(()=>{
  // Keep the chosen item visible after the strip is redrawn, without moving the page.
  const strip=$("aside"), active=strip.querySelector("button.active")
  if(active&&strip.scrollWidth>strip.clientWidth){
    const left=active.offsetLeft-strip.offsetLeft, right=left+active.offsetWidth
    if(left<strip.scrollLeft||right>strip.scrollLeft+strip.clientWidth)strip.scrollLeft=Math.max(0,left-24)
  }
  updateStripFade()
})).observe($("aside"),{childList:true})
// The header slides away while scrolling down and returns on the first scroll up.
{
  let lastY=scrollY
  addEventListener("scroll",()=>{
    const y=Math.max(0,scrollY), header=$("header")
    if(y<header.offsetHeight)header.classList.remove("tucked")
    else if(y>lastY+6)header.classList.add("tucked")
    else if(y<lastY-6)header.classList.remove("tucked")
    if(Math.abs(y-lastY)>6)lastY=y
  },{passive:true})
}
// When the keyboard opens, Android shrinks the page and scrolls the focused field into view, but
// only to the top edge, where the sticky header covers it. Move it to just below the header.
function keepFieldInView(){
  const field=document.activeElement
  if(!field?.matches("input:not([type=checkbox]):not([type=radio]),textarea,select"))return
  // The header's height, not its position, so a header still sliding back in counts as shown.
  const header=$("header"), covered=header.classList.contains("tucked")?0:header.offsetHeight
  const top=field.getBoundingClientRect().top
  if(top<covered+8)scrollBy(0,top-covered-12)
}
// The browser's own "scroll the field into view" then stops below the header too.
const headerSpace=()=>{document.documentElement.style.scrollPaddingTop=$("header").offsetHeight+12+"px"}
headerSpace()
addEventListener("load",headerSpace)
// Android scrolls the field into place only after the keyboard has finished opening, later than the
// focus and resize events. Keep checking for two seconds after them, on every scroll as well.
let watchFieldUntil=0
function watchField(){
  headerSpace()
  watchFieldUntil=Date.now()+2000
  for(const ms of [100,300,700,1200,2000])setTimeout(keepFieldInView,ms)
}
document.addEventListener("focusin",watchField)
addEventListener("resize",()=>{headerSpace();watchField()})
window.visualViewport?.addEventListener("resize",watchField)
addEventListener("scroll",()=>{if(Date.now()<watchFieldUntil)requestAnimationFrame(keepFieldInView)},{passive:true})
function online(word){
  return word?`<a target="_blank" rel="noopener noreferrer" href="https://en.wiktionary.org/wiki/${encodeURIComponent(word)}">Open Wiktionary ↗</a>`:""
}
function attribution(e){
  return `Adapted from ${online(e.word)} by Wiktionary contributors via <a href="https://kaikki.org/dictionary/">Kaikki</a>. Selected glosses and forms, reformatted under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>`
}
function example([phrase,translation]){
  return `<div class="example">${phrase}<small>${translation||""}</small></div>`
}
function notes(e){
  const key=e.lang+"/"+e.word
  const wordNotes={
    "es/andar":["The irregular stem of andar","Use anduv- in the preterite. The endings carry no written accent.","Anduvimos hasta el puerto.","We walked to the port."],
    "es/ir":["Ir or ser?","Both verbs use fui, fuiste, fue, fuimos, fuisteis and fueron. A destination often signals ir.","Fui a Madrid. Fui profesor.","I went to Madrid. I was a teacher."],
    "de/gehen":["Perfect tense with sein","Many verbs of movement to a destination take sein in the perfect. Put the participle at the end of the main clause.","Ich bin nach Hause gegangen.","I went home."],
    "en/go":["Went or gone?","Went is the simple past. Use gone after have, has or had.","She went home. She has gone home."],
    "hu/erdő":["Vowel harmony","Choose the suffix variant that fits the vowels in the stem. For location inside something, ház takes -ban and erdő takes -ben.","a házban · az erdőben","in the house · in the forest"]
  }
  const note=wordNotes[key]
  const intro=note ? `<section><h2>${note[0]}</h2><p>${note[1]}</p>${example(note.slice(2))}</section>` :
    "<p>No word-specific note yet. Browse the language guide by level.</p>"
  return intro+`<button class="library-link" data-page="Grammar" data-guide="${e.lang}">Explore ${languages[e.lang]} grammar →</button>`
}
function meanings(e){
  return translations(e)+meaningSection(e)+e.senses.map((sense,i)=>`<section class="meaning"><span class="number">${i+1}</span><div>${escapeText(sense)}${e.examples?.[i]?example(e.examples[i]):""}</div></section>`).join("")+thesaurus(e)+
    (e.related?`<div class="meta">Related ${e.related.map(w=>`<button class="pill" data-word="${w}">${w}</button>`).join("")}</div>`:"")+formsSection(e)
}
function formLabel(e,label,words){
  if(e.pack)return describeForm(e,label)
  if(words.length!==6)return label
  const people=e.lang==="es"?["yo","tú","él/ella/usted","nosotros","vosotros","ellos/ustedes"]:["ich","du","er/sie/es","wir","ihr","sie/Sie"]
  return label+" · "+people.filter((_,i)=>fold(words[i])===fold(input.value)).join(", ")
}
// Words from a translation pack have no forms. The definition packs that ship with the app do:
// the first time such a word is opened, the pack for its language loads once, without being
// installed, and lends the word the forms of its entry with the most of them (the verb comer,
// not the noun el comer).
const bundledForms=new Map()
function bundledFormsFor(lang){
  if(!bundledForms.has(lang)){
    const pack=catalog.find(p=>p.lang===lang&&p.path)
    bundledForms.set(lang,!pack?Promise.resolve(null):readPack(pack.path).then(blob=>blob.text()).then(text=>{
      const best=new Map(), alias=new Map()
      for(const entry of JSON.parse(text).entries){
        const n=Object.keys(entry.forms||{}).length
        if(n&&n>(best.get(entry.word)?.n||0))best.set(entry.word,{n,pos:entry.pos,forms:entry.forms})
      }
      // Other infinitives of an entry, such as vestirse under vestir, find it too.
      for(const [word,hit] of best)for(const other of hit.forms.infinitive||[])
        if(other!==word&&!best.has(other)&&!alias.has(other))alias.set(other,hit)
      return {name:pack.name,best,alias}
    }).catch(()=>null))
  }
  return bundledForms.get(lang)
}
function lendForms(e){
  if(Object.keys(e.forms).length||e.formsTried)return
  e.formsTried=true
  bundledFormsFor(e.lang).then(found=>{
    const hit=found?.best.get(e.word)||found?.alias.get(e.word)
    if(!hit)return
    Object.assign(e,{forms:hit.forms,formsPos:hit.pos,formsFrom:found.name})
    if(selected===e)render()
  })
}
const formsTitle=e=>(e.formsPos||e.pos)==="verb"?"Conjugation":"Forms"
// The forms again at the end of Meanings, below the synonyms and antonyms.
const formsSection=e=>Object.keys(e.forms).length?`<section class="forms-inline"><h2>${formsTitle(e)}</h2>${formTable(e)}</section>`:""
function formTable(e){
  const people=e.lang==="es"?["yo","tú","él / ella / usted","nosotros/as","vosotros/as","ellos / ellas / ustedes"]:["ich","du","er / sie / es","wir","ihr","sie / Sie"]
  const highlight=w=>fold(w)===fold(input.value)?`<mark>${escapeText(w)}</mark>`:escapeText(w)
  if(e.formsFrom)return inflectionTables(e,highlight)+
    `<p class="muted forms-credit">Forms from the ${escapeText(e.formsFrom)} included with LexiCache, adapted from ${online(e.word)} by Wiktionary contributors via <a href="https://kaikki.org/dictionary/">Kaikki</a> under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>`
  if(e.pack)return inflectionTables(e,highlight)
  return Object.entries(e.forms).map(([label,words])=>!e.pack&&words.length===6?
    `<section><h2>${label}</h2><table>${words.map((w,i)=>`<tr><td>${people[i]}</td><td>${highlight(w)}</td></tr>`).join("")}</table></section>`:
    `<table><tr><td>${escapeText(label)}</td><td>${words.map(highlight).join(", ")}</td></tr></table>`).join("")
}

const database=new Promise((resolve,reject)=>{
  const request=indexedDB.open("folio",1)
  request.onupgradeneeded=()=>request.result.createObjectStore("packs",{keyPath:"name"})
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
})
async function store(action,value){
  const db=await database
  return new Promise((resolve,reject)=>{
    const tx=db.transaction("packs","readwrite")
    const request=tx.objectStore("packs")[action](value)
    tx.oncomplete=()=>resolve(request.result)
    tx.onabort=()=>reject(tx.error)
  })
}
async function refresh(){
  const stored=await store("getAll")
  packs=stored.filter(p=>!p.kind)
  const updated=stored.filter(p=>p.kind)
  // Reindex every time: a definition pack can add a language as well.
  additions=updated
  indexResources()
  indexEntries()
  search(false)
}
function showPacks(){
  const extras=packs.filter(p=>!catalog.some(c=>c.name===p.name))
  article.innerHTML=`<button class="link back" data-page="Settings">← Settings</button><h2>Offline dictionaries</h2>
    <p>Translation and grammar packs load automatically. Install a definition pack for English explanations and inflected forms.</p>
    <p role="status">${escapeText(message)}</p>
    <p><a href="#included" id="included-link">Browse included translation and grammar packs ↓</a> · <a href="#sources" id="sources-link">Get more from free sources ↓</a></p>
    <h2>Optional definition packs</h2>
    <div class="pack-list">${catalog.map((c,i)=>{
      const index=packs.findIndex(p=>p.name===c.name)
      return `<section><div class="row"><h2>${languages[c.lang]}</h2>${index>=0?'<span class="pill">Installed</span>':""}</div>
        <p class="muted">${c.words.toLocaleString()} headwords · ${(c.size/1e6).toFixed(1)} MB</p>
        <div class="row">${index>=0?`<button data-remove="${index}">Remove</button>`:
        `<button class="primary" data-install="${i}">Install pack</button>`}
        <a download href="${c.path}">Download JSON</a></div></section>`
    }).join("")}</div>
    <small>Selected entries from English Wiktionary via Kaikki · CC BY-SA 4.0. Coverage is partial.</small>
    ${extras.map(p=>`<section class="row">${escapeText(p.name)} · ${languages[p.lang]} · ${p.entries.length} entries <button data-definition="${packs.indexOf(p)}">Save JSON</button><button data-remove="${packs.indexOf(p)}">Remove</button></section>`).join("")}
    ${additions.map((p,i)=>`<section class="row">${escapeText(p.name)} · ${p.kind} <button data-extra="${i}">Remove</button></section>`).join("")}
    <section><h2>Import a pack</h2><p><a download href="packs/PACKS.md">Format guide</a> · <a download href="packs/lexicache.schema.json">JSON Schema</a></p>
    <button class="primary" data-page="Settings">Download or import files</button></section>${resourceList()}${sourcesPanel()}`
}

// WebKitGTK and Qt support local file reads through XMLHttpRequest.
function readPack(path){
  return new Promise((resolve,reject)=>{
    const request=new XMLHttpRequest()
    request.open("GET",path)
    request.responseType="blob"
    request.onload=()=>request.response?.size && (request.status===200 ||
      (location.protocol==="file:" && request.status===0))?resolve(request.response):reject()
    request.onerror=reject
    request.send()
  })
}
async function install(blob,name){
  try{
    assertPack(blob.size<=MAX_PACK,"Converted pack exceeds 10 MB. Split the source first.")
    const p=validatedPack(JSON.parse(await blob.text()))
    await store("put",{...p,name})
    message=name+" installed."
    await refresh()
  }catch(error){
    message="Could not install. "+error.message
    render()
  }
}
// Only the results change while typing, so the search box keeps its focus.
document.addEventListener("input",event=>{
  if(event.target.id!=="grammar-search")return
  grammarQuery=event.target.value
  showGrammarResults()
  suggestGrammar(event.target)
})
function showGrammarResults(){
  const box=$("#grammar-results")
  if(box)box.innerHTML=grammarResults(grammarLang,$("#grammar-source").value,grammarQuery)
}
// A chosen suggestion becomes the search.
function setGrammarQuery(value){
  const field=$("#grammar-search")
  if(field)field.value=value
  grammarQuery=value
  showGrammarResults()
}
document.addEventListener("keydown",event=>{
  if(event.target.id!=="grammar-search")return
  if(event.key==="Enter"){event.preventDefault();event.target.blur()}
  else if(event.key==="Escape"&&event.target.value){event.target.value="";event.target.dispatchEvent(new Event("input",{bubbles:true}))}
})
document.addEventListener("change",event=>{
  if(event.target.id!=="grammar-source")return
  const chosen=JSON.parse(localStorage.grammarSources||"{}")
  chosen[grammarLang]=event.target.value
  localStorage.grammarSources=JSON.stringify(chosen)
  render()
})
document.addEventListener("click",async event=>{
  const meaningLink=event.target.closest(".meaning-link")
  if(meaningLink){event.preventDefault();$("#by-meaning")?.scrollIntoView({behavior:"smooth"});return}
  if(event.target.id==="included-link"||event.target.id==="sources-link"){
    event.preventDefault()
    $(event.target.id==="included-link"?"#included":"#sources").scrollIntoView()
    return
  }
  const button=event.target.closest("button")
  if(!button)return
  const d=button.dataset
  if(d.page&&d.page===page&&button.closest("nav")){
    // Tapping the section you are in returns to its top and keeps your place in it.
    window.scrollTo({top:0,behavior:"smooth"})
  }else if(d.page){
    if(d.guide) localStorage.grammarLang=grammarLang=d.guide
    pendingFiles=[]
    page=d.page
    window.scrollTo(0,0)
    input.value=""
    search(false)
  }else if(d.index!==undefined){
    selected=matches[d.index]
    tab="Meanings"
    render()
  }else if(d.translation){
    page="Dictionary"
    // The chip may also show a transliteration; look up the word itself.
    input.value=d.term||button.textContent
    const reverse=lookupTerms(d.translation,input.value)
    setPair(d.translation,target.value && reverse.has(d.origin)?d.origin:"")
    window.scrollTo(0,0)
  }else if(d.mode){
    if(d.mode==="system")delete localStorage.theme
    else localStorage.theme=d.mode
    applyTheme()
    render()
  }else if(d.accent){
    localStorage.palette=d.accent
    applyTheme()
    render()
  }else if(d.synonym){
    page="Dictionary"
    input.value=button.textContent
    setPair(d.synonym,target.value===d.synonym?"":target.value)
    window.scrollTo(0,0)
  }else if(d.word){
    input.value=d.word
    page="Dictionary"
    search()
  }else if(d.tab){
    tab=d.tab
    render()
  }else if(d.lang){
    localStorage.grammarLang=grammarLang=d.lang
    render()
  }else if(d.level){
    localStorage.grammarLevel=level=d.level
    render()
  }else if(button.id==="save"){
    if(!saved.delete(selected.key))saved.add(selected.key)
    localStorage.folioSaved=JSON.stringify([...saved])
    search(false)
  }else if(d.install!==undefined){
    button.disabled=true
    button.textContent="Installing…"
    const pack=catalog[d.install]
    try{
      await install(await readPack(pack.path),pack.name)
    }catch{message="Unable to read this pack. Check the installation or connection.";render()}
  }else if(d.extra!==undefined){
    await store("delete",additions[d.extra].name)
    message="Pack removed."
    await refresh()
  }else if(d.remove!==undefined){
    await store("delete",packs[d.remove].name)
    message="Pack removed."
    await refresh()
  }
})
input.oninput=()=>{search();suggestWords()}
language.onchange=target.onchange=()=>setPair(language.value,target.value)
// Voice input fills the search box; the result is looked up straight away.
if(canListen()){
  const mic=$("#mic")
  mic.hidden=false
  mic.onclick=()=>listen(language.value,mic,(text,partial)=>{input.value=text;if(!partial)search()})
}
$("form").onsubmit=event=>{event.preventDefault();search();input.blur()}
indexEntries()
search()
loadResources()
refresh().catch(()=>{message="Local pack storage is unavailable.";render()})
if(!["folio.invalid","appassets.androidplatform.net"].includes(location.hostname) && location.protocol!=="file:" && "serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js")
