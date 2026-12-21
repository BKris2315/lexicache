"use strict"
// Free sources for more material: download pages, plus direct installs where the format is
// one LexiCache reads. Every link opens in the system browser.
const ANKILANGS="https://github.com/ankilangs/ankilangs/releases/download/"
const TATOEBA="https://github.com/Vuizur/tatoeba-to-anki/releases/download/latest/"
const FREE_SOURCES=[
  {group:"Dictionaries",items:[
    {name:"FreeDict",text:"About 350 bilingual dictionaries in 50 languages. Install any of them in Settings, or download the files and import them as they come.",
      url:"https://freedict.org/downloads/",action:{label:"Browse in Settings",settings:"freedict"}},
    {name:"WikDict",text:"Wiktionary translations for many language pairs. Download a TEI file and import it in Settings.",url:"https://www.wikdict.com/page/download"},
    {name:"Kaikki (Wiktionary)",text:"Definitions and inflected forms from Wiktionary as JSONL. Import an English-edition extract in Settings.",url:"https://kaikki.org/dictionary/"}]},
  {group:"Thesaurus",items:[
    {name:"Wiktionary synonyms via Kaikki",text:"The source of the built-in thesaurus. build_thesaurus.py turns an extract into a thesaurus pack.",url:"https://kaikki.org/dictionary/rawdata.html"},
    {name:"Open English WordNet",text:"A large English thesaurus and lexical database (CC BY 4.0). Its XML format is not importable yet.",url:"https://en-word.net/"},
    {name:"OpenThesaurus",text:"A community German thesaurus (LGPL). Its text download is not importable yet.",url:"https://www.openthesaurus.de/about/download"}]},
  {group:"Grammar",items:[
    {name:"Grimm Grammar (German)",text:"Reference grammar of Deutsch im Blick, CC BY 4.0.",url:"https://coerll.utexas.edu/gg/"},
    {name:"Willkommen: Deutsch für alle",text:"First-year German textbook, CC BY-NC-SA 4.0.",url:"https://pressbooks.openeducationalberta.ca/willkommen-deutsch/"},
    {name:"Trayectos (Spanish)",text:"Beginner Spanish course, CC BY-SA 4.0.",url:"https://trayectosoer.org/"},
    {name:"Spanish Grammar in Context",text:"Explanations with real examples, CC BY-NC-SA 4.0.",url:"https://grammar.spanishintexas.org/"},
    {name:"Explorations 1 (English)",text:"Grammar for experienced beginners, CC BY-NC-SA 4.0.",url:"https://openoregon.pressbooks.pub/explorations1/"},
    {name:"ESL Grammar: The Way You Like It",text:"Beginner to intermediate English, CC BY-NC 4.0.",url:"https://human.libretexts.org/Bookshelves/Languages/English_as_a_Second_Language/ESL_Grammar_The_Way_You_Like_It_(Bissonnette)"},
    {name:"Advanced Academic Grammar for ESL",text:"Advanced English, CC BY 4.0.",url:"https://open.umn.edu/opentextbooks/textbooks/1074"},
    {name:"Wikibooks language courses",text:"Community-written courses, CC BY-SA 4.0.",url:"https://en.wikibooks.org/wiki/Subject:Languages"},
    {name:"Ginever's Hungarian Grammar (1909)",text:"Public domain in the USA; dated spelling.",url:"https://www.gutenberg.org/ebooks/76725"}]},
  {group:"Anki decks",items:[
    {name:"AnkiWeb shared decks",text:"Thousands of community decks. Download an .apkg file and import it under Cards.",url:"https://ankiweb.net/shared/decks"},
    {name:"AnkiLangs",text:"625 basic words with pronunciation, collaboratively edited.",url:"https://github.com/ankilangs/ankilangs/releases",decks:[
      ["English → Spanish",ANKILANGS+"EN_to_ES_625_Words%2F1.0.0/Spanish.EN.to.ES._.625.Words._.AnkiLangs.org.apkg",5.1],
      ["German → Spanish",ANKILANGS+"DE_to_ES_625_Words%2F1.0.0/Spanisch.DE.zu.ES._.625.Worter._.AnkiLangs.org.apkg",5.1],
      ["English → German",ANKILANGS+"EN_to_DE_625_Words%2F0.2.0/German.EN.to.DE.-.625.Words.-.AnkiLangs.org.-.v0.2.0.apkg",2.9]]},
    {name:"Tatoeba sentence decks",text:"About 9,000 short sentences each, easiest first. Large downloads because they include audio, which LexiCache skips.",
      url:"https://github.com/Vuizur/tatoeba-to-anki/releases/tag/latest",decks:[
      ["Hungarian → English",TATOEBA+"hun_eng.apkg",123],["Spanish → English",TATOEBA+"spa_eng.apkg",141],["German → English",TATOEBA+"deu_eng.apkg",178]]},
    {name:"Xefjord's decks",text:"80 free decks across 69 languages, linked from a Reddit post.",
      url:"https://www.reddit.com/r/languagelearning/comments/m307mm/80_free_anki_decks_across_69_languages_xefjords/"}]}
]

// Meaning table languages beyond the built-in ones, published next to the app's source code.
const MEANINGS="https://raw.githubusercontent.com/BKris2315/lexicache/main/meanings/"
let meaningList=null
function meaningsPanel(){
  const installed=new Set(additions.filter(p=>p.kind==="senses").map(p=>p.lang))
  const rows=meaningList?.files.map(f=>`<div class="resource row"><div><strong>${escapeText(languages[f.lang])}</strong><br><small>${f.rows.toLocaleString()} meanings · ${(f.size/1e6).toFixed(1)} MB</small></div>
    ${installed.has(f.lang)?'<span class="pill">Installed</span>':`<button class="primary" data-meaning-lang="${escapeText(f.lang)}">Install</button>`}</div>`).join("")
  return `<section class="sources" id="meaning-languages"><h3>Meaning table languages</h3>
    <p class="muted">Add a language to the meaning table: its words then connect to every other language by sense, from English Wiktionary's translation tables (CC BY-SA 4.0). German, Spanish and Hungarian are included.</p>
    ${meaningList?rows:'<button class="primary" data-meaning-list>Show languages</button>'}
    <p id="meaning-status" role="status"></p></section>`
}
async function installMeaning(button){
  const lang=button.dataset.meaningLang, status=$("#meaning-status")
  button.disabled=true
  try{
    const bytes=await fetchRemote(MEANINGS+"senses-"+lang+".json",n=>{status.textContent=`Downloading ${languages[lang]}: ${(n/1e6).toFixed(1)} MB…`},12_000_000)
    const pack=JSON.parse(decode(bytes))
    assertPack(pack.edition===senseEdition,"This meaning table belongs to another edition. Update LexiCache first.")
    await install(new Blob([bytes]),"Meanings · "+lang)
    status.textContent=message
  }catch(error){status.textContent="Could not install. "+error.message;button.disabled=false}
}

function sourcesPanel(){
  const link=(url,label)=>`<a href="${escapeText(url)}" target="_blank" rel="noopener noreferrer">${escapeText(label)} ↗</a>`
  return `<h2 id="sources">Get more from free sources</h2>
    <p>Open a source to download files, or install directly where LexiCache reads the format.${nativeHost()?"":" Direct installs need the desktop or Android app, except FreeDict."}</p>
    <p id="source-status" role="status"></p>
    ${meaningsPanel()}
    ${FREE_SOURCES.map(({group,items})=>`<section class="sources"><h3>${group}</h3>${items.map(item=>`<div class="source">
      <div><strong>${escapeText(item.name)}</strong> · ${link(item.url,"Open")}<br><small>${escapeText(item.text)}</small></div>
      ${item.action?`<button class="primary" data-source-settings="${item.action.settings}">${item.action.label}</button>`:""}
      ${item.decks?`<div class="source-decks">${item.decks.map(([label,url,mb])=>
        `<button data-source-deck="${escapeText(url)}">${escapeText(label)} <small>${mb} MB</small></button>`).join("")}</div>`:""}
    </div>`).join("")}</section>`).join("")}`
}

async function installSourceDeck(button){
  const url=button.dataset.sourceDeck, status=$("#source-status")
  const name=decodeURIComponent(url.slice(url.lastIndexOf("/")+1))
  button.disabled=true
  try{
    const bytes=await fetchRemote(url,(n,total)=>{status.textContent=`Downloading ${name}: ${(n/1e6).toFixed(1)}${total?" of "+(total/1e6).toFixed(0):""} MB…`},220_000_000)
    status.textContent=""
    page="Cards"
    cardView={mode:"home"}
    await readAnkiFile(new File([bytes],name))
    window.scrollTo(0,document.querySelector(".anki-import")?.offsetTop||0)
  }catch(error){
    status.textContent="Could not download. "+error.message
    button.disabled=false
  }
}

document.addEventListener("click",event=>{
  const button=event.target.closest("button")
  if(!button)return
  if(button.dataset.sourceDeck)installSourceDeck(button)
  else if(button.dataset.meaningList!==undefined){
    fetchRemote(MEANINGS+"index.json",null,200_000).then(b=>{meaningList=JSON.parse(decode(b));render();$("#meaning-languages")?.scrollIntoView()})
      .catch(error=>{$("#meaning-status").textContent="Could not load the list. "+error.message})
  }
  else if(button.dataset.meaningLang)installMeaning(button)
  else if(button.dataset.sourceSettings){
    page="Settings"
    render()
    document.getElementById(button.dataset.sourceSettings)?.scrollIntoView()
  }
})
