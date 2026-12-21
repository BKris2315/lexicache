"use strict"
// Word cards: decks built by hand, at random, by topic or from saved words, studied with
// spaced repetition. Decks and progress stay in localStorage on this device.
const DECKS_KEY="lexicacheDecks", NEW_PER_DAY=20, DAY=86400000
// Per-deck settings, with defaults for decks made by earlier versions.
const newPerDay=deck=>Number.isFinite(deck.newPerDay)?deck.newPerDay:NEW_PER_DAY
const repeatsMissed=deck=>deck.repeatMissed!==false
const sessionSize=deck=>Number.isFinite(deck.sessionSize)&&deck.sessionSize>0?deck.sessionSize:20
let decks=loadDecks(), cardView={mode:"home"}, cardMessage=""

function loadDecks(){
  try{
    const list=JSON.parse(localStorage[DECKS_KEY]||"[]")
    return Array.isArray(list)?list.filter(d=>d&&Array.isArray(d.cards)&&isLang(d.lang)):[]
  }catch{return []}
}
function saveDecks(){
  try{localStorage[DECKS_KEY]=JSON.stringify(decks)}
  catch{cardMessage="Storage is full. Delete a large deck to keep new progress."}
}
const deckById=id=>decks.find(d=>d.id===id)
const today=()=>new Date().toDateString()
const newCard=(word,back)=>({word,...(back?{back}:{}),due:0,ivl:0,ease:2.5,reps:0,lapses:0})

function createDeck(name,lang,target,words){
  const deck={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),name,lang,target,
    created:Date.now(),reverse:false,cards:[]}
  addWords(deck,words)
  decks.push(deck)
  saveDecks()
  return deck
}
function addWords(deck,words){
  const have=new Set(deck.cards.map(c=>c.word))
  let added=0
  for(const item of words){
    const [word,back]=Array.isArray(item)?item:[item]
    if(isText(word)&&!have.has(word)){deck.cards.push(newCard(word.trim(),back));have.add(word);added++}
  }
  return added
}

// Translations in a useful order: those that translate back to the word first ("dog" for
// "perro" before "alligator clip"), then shorter ones.
function ranked(lang,word,target){
  const terms=[...(lookupTerms(lang,word).get(target)||[])]
  const back=t=>lookupTerms(target,t).get(lang)?.has(word)?0:1
  return terms.map(t=>[back(t),t.length,t]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2])
}
// What the back of a card shows. Imported cards carry their own back.
function cardBack(deck,card){
  const parts=[]
  if(card.back)parts.push(`<p class="card-answer">${escapeText(card.back)}</p>`)
  if(card.note)parts.push(`<p class="card-note">${escapeText(card.note)}</p>`)
  if(deck.target){
    const terms=ranked(deck.lang,card.word,deck.target).slice(0,8)
    if(terms.length&&!card.back)parts.push(`<p class="card-answer" lang="${deck.target}">${terms.map(escapeText).join(", ")}</p>`)
  }
  const defined=entries.filter(e=>e.lang===deck.lang&&e.word===card.word&&e.senses.length)
  for(const e of defined.slice(0,2))
    parts.push(`<p class="card-sense"><span class="pill">${escapeText(e.pos)}</span> ${escapeText(e.senses[0])}</p>`)
  const similar=lookupThesaurus(deck.lang,card.word).find(g=>g.synonyms)
  if(similar)parts.push(`<p class="muted">Similar: ${similar.synonyms.slice(0,5).map(escapeText).join(", ")}</p>`)
  return parts.join("")||'<p class="muted">No translation or definition available. Look it up in Dictionary.</p>'
}
function cardFront(deck,card){
  if(!deck.reverse)return `<p class="card-word" lang="${deck.lang}">${escapeText(card.word)}</p>`
  const terms=card.back?[card.back]:ranked(deck.lang,card.word,deck.target).slice(0,4)
  return `<p class="card-word" lang="${deck.target||deck.lang}">${terms.length?terms.map(escapeText).join(", "):escapeText(card.word)}</p>`
}
const hasBack=(deck,word)=>!deck.target||lookupTerms(deck.lang,word).has(deck.target)
// Keep words that can be answered, and only one word per answer: "guisante" and "arveja"
// are both "borsó", which would make two identical cards.
function answerable(lang,target,words){
  const seen=new Set(), kept=[]
  for(const word of words){
    if(!hasBack({lang,target},word))continue
    const answer=target?[...lookupTerms(lang,word).get(target)].map(fold).sort().join("|"):fold(word)
    if(!seen.has(answer)){seen.add(answer);kept.push(word)}
  }
  return kept
}
function topicOptions(lang,target,chosen){
  const list=Object.entries(topicsFor(lang)).map(([topic,words])=>[topic,answerable(lang,target,words).length])
  if(!list.length)return "<option value=''>Loading topics…</option>"
  const pick=list.some(([t,n])=>t===chosen&&n)?chosen:list.find(([,n])=>n)?.[0]
  return list.map(([topic,n])=>`<option value="${escapeText(topic)}" ${topic===pick?"selected":""} ${n?"":"disabled"}>${escapeText(topic)} · ${n} word${n===1?"":"s"}</option>`).join("")
}

// Candidate words for random and topic decks.
function topicsFor(lang){
  const merged={}
  for(const p of topicPacks.filter(p=>p.lang===lang))
    for(const [topic,words] of Object.entries(p.entries))merged[topic]=[...new Set([...(merged[topic]||[]),...words])]
  return merged
}
function randomWords(lang,target,count){
  const pool=new Set(Object.values(topicsFor(lang)).flat())
  for(const e of entries)if(e.lang===lang&&e.pack)pool.add(e.word)
  let words=[...pool]
  if(answerable(lang,target,words).length<count){
    // Fall back to plain headwords from the translation packs.
    for(const p of translationPacks)if(p.lang===lang&&(!target||p.target===target))
      for(const w of Object.keys(p.entries))if(/^\p{L}[\p{L} '-]*$/u.test(w)&&w.length>2)pool.add(w)
    words=[...pool]
  }
  for(let i=words.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[words[i],words[j]]=[words[j],words[i]]}
  return answerable(lang,target,words).slice(0,count)
}

// Spaced repetition after SM-2: intervals in days, ease between 1.3 and 3.
function schedule(card,grade){
  const next={...card}
  if(grade===0){next.reps=0;next.ivl=0;next.lapses++;next.ease=Math.max(1.3,card.ease-0.2);next.due=Date.now()+60000;return next}
  if(grade===1){next.ivl=Math.max(1,Math.round(card.ivl*1.2));next.ease=Math.max(1.3,card.ease-0.15)}
  else if(grade===2)next.ivl=card.reps===0?1:card.reps===1?3:Math.round(card.ivl*card.ease)
  else{next.ivl=card.reps===0?4:Math.round(Math.max(card.ivl,1)*card.ease*1.3);next.ease=Math.min(3,card.ease+0.15)}
  next.reps++
  next.due=Date.now()+next.ivl*DAY
  return next
}
const intervalLabel=card=>card.ivl?(card.ivl<30?card.ivl+"d":card.ivl<365?Math.round(card.ivl/30)+"mo":(card.ivl/365).toFixed(1)+"y"):"<10m"
function deckStats(deck){
  const now=Date.now(), unseen=deck.cards.filter(c=>!c.reps&&!c.lapses)
  const fresh=deck.newDay===today()?deck.newCount||0:0
  return {total:deck.cards.length,due:deck.cards.filter(c=>(c.reps||c.lapses)&&c.due<=now).length,
    fresh:Math.min(unseen.length,Math.max(0,newPerDay(deck)-fresh)),learned:deck.cards.filter(c=>c.ivl>=21).length}
}
function studyQueue(deck){
  const now=Date.now(), s=deckStats(deck)
  const due=deck.cards.filter(c=>(c.reps||c.lapses)&&c.due<=now).sort((a,b)=>a.due-b.due)
  const unseen=deck.cards.filter(c=>!c.reps&&!c.lapses).slice(0,s.fresh)
  return [...due,...unseen].slice(0,sessionSize(deck)).map(c=>c.word)
}
// A practice session of random cards from the whole deck; it does not change the schedule.
function drawQueue(deck){
  const words=deck.cards.map(c=>c.word)
  for(let i=words.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[words[i],words[j]]=[words[j],words[i]]}
  return words.slice(0,sessionSize(deck))
}

function showCards(){
  const aside=$("aside")
  aside.innerHTML=`<h3>Decks · ${decks.length}</h3>`+decks.map(d=>{
    const s=deckStats(d)
    return `<button data-deck="${d.id}" class="${cardView.deckId===d.id?"active":""}">${escapeText(d.name)}<small>${s.due+s.fresh?`${s.due+s.fresh} to study`:`${s.total} cards`}</small></button>`
  }).join("")+'<button class="library-link" data-deck-action="home">+ New deck</button>'
  const deck=deckById(cardView.deckId)
  if(cardView.mode==="study"&&deck)return studyView(deck)
  if(cardView.mode==="deck"&&deck)return deckView(deck)
  if(cardView.mode!=="home")cardView={mode:"home"}
  homeView()
}

function homeView(){
  const lang=localStorage.cardLang||language.value||"es"
  const answer=localStorage.cardTarget??(target.value&&target.value!==lang?target.value:lang==="en"?"":"en")
  // Any language: an imported Anki deck can be in a language without dictionaries.
  const options=(selected,all)=>languageOptions(selected,all?`<option value="" ${selected===""?"selected":""}>Definitions only</option>`:"")
  article.innerHTML=`<h2>Word cards</h2>
    <p>Build a deck, then study it a few minutes a day. Cards you know come back less often, cards you miss come back soon.</p>
    <p role="status">${escapeText(cardMessage)}</p>
    <section class="deck-form">
      <div class="row"><label>Learn<select id="deck-lang">${options(lang)}</select></label>
        <label>Answer in<select id="deck-target">${options(answer===lang?"":answer,true)}</select></label></div>
      <div class="levels" role="group" aria-label="How to build the deck">${[["topic","By topic"],["random","Random"],["saved","Saved words"],["manual","Empty"]]
        .map(([id,label])=>`<button data-deck-build="${id}" aria-pressed="${(cardView.build||"topic")===id}" class="${(cardView.build||"topic")===id?"active":""}">${label}</button>`).join("")}</div>
      ${(cardView.build||"topic")==="topic"?`<label>Topic<select id="deck-topic">${topicOptions(lang,answer===lang?"":answer,cardView.topic)}</select></label>
        <small class="muted">Counts show the words that have an answer in the chosen language.</small>`:""}
      ${["topic","random"].includes(cardView.build||"topic")?`<label>Cards<input id="deck-count" type="number" min="5" max="200" value="20"></label>`:""}
      <label>Deck name<input id="deck-name" placeholder="Named automatically"></label>
      <button class="primary" data-deck-action="create">Create deck</button>
    </section>
    <section><h2>Import cards</h2>
      <p>Choose an Anki deck (.apkg) or a CSV or TSV file with the word in the first column and the answer in the second. The deck uses the languages chosen above.</p>
      <input id="deck-import" type="file" accept=".apkg,.colpkg,.csv,.tsv,.txt" aria-label="Import cards">
      ${ankiPanel()}</section>
    <small>Topic lists come from English Wiktionary categories via Kaikki · CC BY-SA 4.0. Frequency ranking by wordfreq.</small>`
}

function deckView(deck){
  const s=deckStats(deck), now=Date.now()
  const rows=deck.cards.slice(0,300).map((c,i)=>{
    const when=!c.reps&&!c.lapses?"New":c.due<=now?"Due":new Date(c.due).toLocaleDateString()
    return `<tr><td lang="${deck.lang}"><button class="link" data-card-look="${i}">${escapeText(c.word)}</button></td><td>${when}</td>
      <td><button data-card-remove="${i}" aria-label="Remove ${escapeText(c.word)}">✕</button></td></tr>`
  }).join("")
  article.innerHTML=`<div class="row"><h3>${languages[deck.lang]}${deck.target?" → "+languages[deck.target]:" · definitions"}</h3>
      <button data-deck-action="delete">Delete deck</button></div>
    <h1>${escapeText(deck.name)}</h1>
    <p role="status">${escapeText(cardMessage)}</p>
    <div class="deck-stats"><span><strong>${s.due}</strong> due</span><span><strong>${s.fresh}</strong> new today</span>
      <span><strong>${s.learned}</strong> learned</span><span><strong>${s.total}</strong> cards</span></div>
    <div class="row deck-actions"><button class="primary" data-deck-action="study" ${s.due+s.fresh?"":"disabled"}>Study ${Math.min(s.due+s.fresh,sessionSize(deck))||""}</button>
      <button data-deck-action="draw" ${deck.cards.length?"":"disabled"} title="Random cards from the whole deck, without changing when they are due">Draw ${Math.min(sessionSize(deck),deck.cards.length)} random</button>
      <button data-deck-action="reverse" aria-pressed="${!!deck.reverse}">${deck.reverse?"Answer → word":"Word → answer"}</button>
      <button data-deck-action="export">Export for Anki</button></div>
    <div class="row deck-modes" role="group" aria-label="Study mode"><small class="muted">Study by</small>${Object.entries(MODES).map(([id,label])=>
      `<button data-deck-action="mode" data-study="${id}" aria-pressed="${(deck.mode||"mixed")===id}">${label}</button>`).join("")}</div>
    <small class="muted">${{mixed:"New words as multiple choice, known words typed.",choose:"Pick the answer from four.",type:"Type the answer. Accents and articles are forgiven.",flip:"Reveal the answer and grade yourself, as in Anki."}[deck.mode||"mixed"]}</small>
    <div class="row deck-settings"><label>Cards per session<input id="deck-session" type="number" min="1" max="9999" value="${sessionSize(deck)}"></label>
      <label>New cards per day<input id="deck-new" type="number" min="0" max="9999" value="${newPerDay(deck)}"></label>
      <label class="switch"><input id="deck-repeat" type="checkbox" ${repeatsMissed(deck)?"checked":""}> Repeat missed cards in the session</label></div>
    ${s.due+s.fresh?"":"<p class=\"muted\">Nothing due right now. Draw random cards to practise, raise the new cards per day, or come back later.</p>"}
    <form class="add-card" onsubmit="return false"><input id="card-word" placeholder="Add a word in ${languages[deck.lang]}" lang="${deck.lang}">
      <button data-deck-action="add">Add</button></form>
    <table class="card-list">${rows}</table>${deck.cards.length>300?`<p class="muted">Showing 300 of ${deck.cards.length.toLocaleString()} cards.</p>`:""}`
}

// Study modes. Recognition (choose) suits new words, recall (type) suits known ones.
const MODES={mixed:"Mixed",choose:"Choose",type:"Type",flip:"Flip"}
const ARTICLES=/^(the|a|an|to|der|die|das|ein|eine|el|la|los|las|un|una|a|az|egy)\s+/i
const normal=text=>fold(String(text)).replace(/[.,;:!?¡¿"'’‘“”«»()\[\]–—-]/g,"").replace(ARTICLES,"").replace(/\s+/g," ").trim()
// Accepted answers for the side being asked. Definitions cannot be typed or chosen.
function answers(deck,card){
  if(deck.reverse)return [card.word]
  if(card.back){
    // "house, home" lists alternatives, but "Yes, I do." is one sentence.
    const parts=card.back.split(/[;/]|,(?=\s)/).map(a=>a.trim()).filter(Boolean)
    return parts.every(a=>a.split(/\s+/).length<=3)&&!/[.!?]$/.test(card.back.trim())?parts:[card.back.trim()]
  }
  return deck.target?ranked(deck.lang,card.word,deck.target):[]
}
const shown=list=>list.slice(0,3).join(", ")
const shownAnswer=deck=>shown(answers(deck,deck.cards.find(c=>c.word===cardView.queue[0])))
function cardMode(deck,card){
  const mode=deck.mode||"mixed"
  if(mode==="flip"||!answers(deck,card).length)return "flip"
  if(mode==="mixed")return card.reps>=2||card.ivl>=3?"type":"choose"
  return mode
}
function choices(deck,card){
  const right=shown(answers(deck,card))
  const others=[...new Set(deck.cards.filter(c=>c!==card).map(c=>shown(answers(deck,c))).filter(a=>a&&a!==right))]
  for(let i=others.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[others[i],others[j]]=[others[j],others[i]]}
  if(others.length<3)return null
  const list=[right,...others.slice(0,3)]
  for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
  return list
}
function distance(a,b){
  const row=Array.from({length:b.length+1},(_,i)=>i)
  for(let i=1;i<=a.length;i++){
    let prev=row[0]++
    for(let j=1;j<=b.length;j++){const cur=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,prev+(a[i-1]===b[j-1]?0:1));prev=cur}
  }
  return row[b.length]
}
// 2 Good for a match, 1 Hard for a near miss such as a missing accent or one typo, 0 Again.
function check(deck,card,typed){
  const said=normal(typed)
  if(!said)return 0
  const goal=answers(deck,card).map(normal)
  if(goal.includes(said))return 2
  // About one slip per eight letters still counts as nearly right.
  return goal.some(a=>a.length>=4&&distance(a,said)<=Math.max(1,Math.floor(a.length/8)))?1:0
}

function studyView(deck){
  const queue=cardView.queue||[]
  const card=deck.cards.find(c=>c.word===queue[0])
  if(!card){
    const left=deckStats(deck), more=Math.min(left.due+left.fresh,sessionSize(deck))
    article.innerHTML=`<h2>${cardView.practice?"Practice finished":"Done for now"}</h2><p>${cardView.reviewed||0} cards ${cardView.practice?"practised":"reviewed"} in ${escapeText(deck.name)}.</p>
      <div class="row deck-actions">${more?`<button class="primary" data-deck-action="study">Study ${more} more</button>`:""}
      <button class="${more?"":"primary"}" data-deck-action="draw">Draw ${Math.min(sessionSize(deck),deck.cards.length)} random</button>
      <button data-deck="${deck.id}">Back to deck</button></div>`
    return
  }
  if(cardView.cardWord!==card.word){
    // A new card: pick how to ask it.
    let mode=cardMode(deck,card)
    const options=mode==="choose"?choices(deck,card):null
    if(mode==="choose"&&!options)mode="type"
    Object.assign(cardView,{cardWord:card.word,ask:mode,options,result:null,typed:"",showBack:false})
  }
  const v=cardView, revealed=v.showBack
  const labels=["Again","Hard","Good","Easy"]
  const right=shown(answers(deck,card))
  const hint={flip:"Space shows the answer · 1–4 grade",choose:"Pick an answer · keys 1–4",type:"Type the answer · Enter checks"}[v.ask]
  let ask=""
  if(v.ask==="choose")ask=`<div class="choices">${v.options.map((o,i)=>{
    const state=revealed?(o===right?"right":o===v.picked?"wrong":""):""
    return `<button data-choice="${i}" class="${state}" ${revealed?"disabled":""}><span class="key">${i+1}</span>${escapeText(o)}</button>`
  }).join("")}</div>`
  else if(v.ask==="type")ask=revealed?`<p class="typed ${["wrong","close","right"][v.result]}">${v.typed?escapeText(v.typed):"(no answer)"}
      <span>${["Not quite","Almost","Correct"][v.result]}</span></p>`:
    `<form class="type-answer" onsubmit="return false"><input id="card-typed" autocomplete="off" autocapitalize="off" spellcheck="false"
      lang="${deck.reverse?deck.lang:deck.target}" placeholder="${deck.reverse?languages[deck.lang]:languages[deck.target]||"Answer"}…">
      <button class="primary" data-deck-action="check">Check</button></form>`
  const suggested=v.result??2
  article.innerHTML=`<div class="row"><h3>${escapeText(deck.name)}${v.practice?" · practice":""}</h3><small>${queue.length} left · ${hint}</small></div>
    <section class="study-card">${cardFront(deck,card)}
      ${revealed?`<hr>${deck.reverse?`<p class="card-answer" lang="${deck.lang}">${escapeText(card.word)}</p>`:cardBack(deck,card)}`:""}</section>
    ${ask}
    ${revealed?`<div class="grades">${labels.map((l,g)=>`<button data-grade="${g}" class="${g===suggested?"primary":""}">${l}<small>${v.practice?"&nbsp;":intervalLabel(schedule(card,g))}</small></button>`).join("")}</div>
      <small class="muted">${v.ask==="flip"?"How well did you know it?":"Suggested grade highlighted · Enter accepts it"}</small>`
      :v.ask==="flip"?'<div class="grades"><button class="primary" data-deck-action="show">Show answer</button></div>':""}
    <button class="library-link" data-deck="${deck.id}">End session</button>`
  if(v.ask==="type"&&!revealed)$("#card-typed")?.focus()
}
function choose(deck,i){
  const v=cardView, card=deck.cards.find(c=>c.word===v.queue[0])
  v.picked=v.options[i]
  v.result=v.picked===shown(answers(deck,card))?2:0
  v.showBack=true
  render()
}
function submitTyped(deck){
  const v=cardView, card=deck.cards.find(c=>c.word===v.queue[0])
  v.typed=$("#card-typed")?.value||""
  v.result=check(deck,card,v.typed)
  v.showBack=true
  render()
}

function grade(deck,g){
  const word=cardView.queue[0]
  const i=deck.cards.findIndex(c=>c.word===word)
  const before=deck.cards[i]
  // Practice runs leave the schedule alone.
  if(!cardView.practice){
    if(!before.reps&&!before.lapses){
      if(deck.newDay!==today()){deck.newDay=today();deck.newCount=0}
      deck.newCount++
    }
    deck.cards[i]=schedule(before,g)
  }
  cardView.queue.shift()
  if(g===0&&repeatsMissed(deck))cardView.queue.splice(Math.min(3,cardView.queue.length),0,word)
  cardView.reviewed=(cardView.reviewed||0)+1
  cardView.showBack=false
  cardView.cardWord=null
  saveDecks()
  render()
}

function exportDeck(deck){
  const clean=s=>String(s).replace(/[\t\r\n]+/g," ")
  const lines=deck.cards.map(c=>{
    const back=c.back||[...(lookupTerms(deck.lang,c.word).get(deck.target)||[])].join(", ")||
      entries.find(e=>e.lang===deck.lang&&e.word===c.word)?.senses[0]||""
    return clean(c.word)+"\t"+clean(back)
  })
  const text="#separator:tab\n#html:false\n"+lines.join("\n")+"\n"
  const name="lexicache-"+deck.name.replace(/[^\p{L}\p{N}]+/gu,"-").replace(/^-|-$/g,"").toLowerCase().slice(0,40)+".tsv"
  if(window.LexiCacheAndroid?.saveText){window.LexiCacheAndroid.saveText(name.replace(/[^A-Za-z0-9_.-]/g,"-"),text);return}
  const link=document.createElement("a")
  link.href=URL.createObjectURL(new Blob([text],{type:"text/tab-separated-values"}))
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}

function deckChoices(){
  return {lang:$("#deck-lang").value,target:$("#deck-target").value,name:$("#deck-name").value.trim()}
}
function buildDeck(){
  const {lang,target,name}=deckChoices()
  const build=cardView.build||"topic"
  const count=Math.max(5,Math.min(200,Number($("#deck-count")?.value)||20))
  let words=[], label
  if(build==="topic"){
    const topic=$("#deck-topic").value
    words=answerable(lang,target,topicsFor(lang)[topic]||[]).slice(0,count)
    label=topic
  }else if(build==="random"){
    words=randomWords(lang,target,count)
    label="Random words"
  }else if(build==="saved"){
    words=answerable(lang,target,[...saved].map(k=>JSON.parse(k)).filter(([code])=>code===lang).map(([,word])=>word))
    label="Saved words"
  }else label="My words"
  if(build!=="manual"&&!words.length){cardMessage="No words found for this choice. Try another topic or language.";return render()}
  const deck=createDeck(name||`${languages[lang]} · ${label}`,lang,target,words)
  const short=["topic","random"].includes(build)&&words.length<count
  cardMessage=build==="manual"?"Deck created. Add words below or from any dictionary entry.":
    `${deck.cards.length} cards added.`+(short?` You asked for ${count}, but only ${words.length} ${build==="topic"?label+" ":""}words have ${target?languages[target]+" translations":"definitions"} in the offline dictionaries.`:"")
  cardView={mode:"deck",deckId:deck.id}
  render()
}

// Anki packages: read once, then let the user map note fields to the card.
function ankiPanel(){
  const a=cardView.anki
  if(!a)return ""
  const type=a.types[a.type]
  const samples=a.notes.filter(n=>n.type===type.id).slice(0,400)
  const options=(chosen,none)=>(none?`<option value="-1" ${chosen<0?"selected":""}>Nothing</option>`:"")+
    type.fields.map((f,i)=>`<option value="${i}" ${i===chosen?"selected":""}>${escapeText(f)}</option>`).join("")
  const preview=samples.slice(0,3).map(n=>`<tr><td>${escapeText(ankiText(n.fields[a.front]||""))}</td><td>${escapeText(ankiText(n.fields[a.back]||""))}</td>
    ${a.extra>=0?`<td class="muted">${escapeText(ankiText(n.fields[a.extra]||""))}</td>`:""}</tr>`).join("")
  return `<div class="anki-import deck-form">
    <p><strong>${escapeText(a.decks[a.decks.length-1]||a.file)}</strong> · ${type.count.toLocaleString()} notes</p>
    ${a.types.length>1?`<label>Note type<select id="anki-type">${a.types.map((t,i)=>`<option value="${i}" ${i===a.type?"selected":""}>${escapeText(t.name)} · ${t.count}</option>`).join("")}</select></label>`:""}
    <div class="row"><label>Front<select id="anki-front">${options(a.front)}</select></label>
      <label>Back<select id="anki-back">${options(a.back)}</select></label>
      <label>Also show<select id="anki-extra">${options(a.extra,true)}</select></label></div>
    <table class="card-list">${preview}</table>
    <button class="primary" data-deck-action="anki-import">Import ${type.count.toLocaleString()} cards</button></div>`
}
function ankiDefaults(a){
  const type=a.types[a.type]
  const samples=a.notes.filter(n=>n.type===type.id).slice(0,50).map(n=>n.fields)
  ;[a.front,a.back]=guessFields(type.fields,samples)
  const example=type.fields.findIndex((f,i)=>i!==a.front&&i!==a.back&&/example|sentence|context|spanish|german|hungarian|notes?$/i.test(f)&&samples.some(s=>ankiText(s[i]||"")))
  a.extra=example
}
async function readAnkiFile(file){
  try{
    cardMessage="Reading "+file.name+"…"
    render()
    await tick()
    const bytes=new Uint8Array(await file.arrayBuffer())
    const a={file:file.name.replace(/\.[^.]+$/,""),...readApkg(bytes),type:0}
    ankiDefaults(a)
    // Guess the studied language from the deck name, e.g. "5000 Spanish Words".
    const title=(a.decks.join(" ")+" "+a.file).toLowerCase()
    const guess=Object.entries({es:/spanish|español|espanol|spanisch/,de:/german|deutsch|alemán/,hu:/hungarian|magyar|ungarisch/})
      .find(([,re])=>re.test(title))?.[0]
    if(guess){localStorage.cardLang=guess;if((localStorage.cardTarget||"en")===guess)localStorage.cardTarget="en"}
    cardView.anki=a
    cardMessage=""
  }catch(error){cardMessage="Could not read this Anki file. "+error.message;cardView.anki=null}
  render()
}
function importAnki(){
  const a=cardView.anki, type=a.types[a.type]
  const {lang,target,name}=deckChoices()
  const rows=[]
  for(const n of a.notes){
    if(n.type!==type.id)continue
    const word=ankiText(n.fields[a.front]||""), back=ankiText(n.fields[a.back]||"")
    if(word&&back)rows.push([word,back,a.extra>=0?ankiText(n.fields[a.extra]||""):""])
  }
  if(!rows.length){cardMessage="Those fields are empty in this deck. Choose others.";return render()}
  const deck=createDeck(name||a.decks[a.decks.length-1]?.split("::").pop()||a.file,lang,target,[])
  const seen=new Set()
  for(const [word,back,note] of rows)if(!seen.has(word)){seen.add(word);deck.cards.push({...newCard(word,back),...(note?{note}:{})})}
  saveDecks()
  cardView={mode:"deck",deckId:deck.id}
  cardMessage=`${deck.cards.length.toLocaleString()} cards imported from Anki.`+(deck.cards.length<rows.length?` ${rows.length-deck.cards.length} repeated words were merged.`:"")
  render()
}

async function importDeck(file){
  if(/\.(apkg|colpkg)$/i.test(file.name))return readAnkiFile(file)
  try{
    const text=await file.text()
    assertPack(text.length<=MAX_INPUT,"File is too large.")
    const rows=new Map()
    const lines=text.split(/\r?\n/).filter(line=>line.trim()&&!line.startsWith("#"))
    const add=(word,back)=>{
      const list=rows.get(word)||[]
      list.push(back)
      rows.set(word,list)
    }
    if(lines.some(line=>line.includes("\t"))){
      // Tab-separated, as Anki exports it. Quotes inside sentences are ordinary text;
      // only a field wrapped entirely in quotes is unwrapped.
      const unquote=f=>/^".*"$/s.test(f)?f.slice(1,-1).replaceAll('""','"'):f
      for(const line of lines){
        const [word,...rest]=line.split("\t").map(f=>unquote(f.trim()))
        const back=rest.filter(Boolean).join(", ")
        if(word&&back)add(word,back)
      }
      assertPack(rows.size,"Expected a word and an answer separated by a tab on each line.")
    }else delimited(lines.join("\n"),",",add)
    const {lang,target,name}=deckChoices()
    const deck=createDeck(name||file.name.replace(/\.[^.]+$/,""),lang,target,[...rows].map(([w,b])=>[w,b.join(", ")]))
    cardMessage=`${deck.cards.length} cards imported.`
    cardView={mode:"deck",deckId:deck.id}
  }catch(error){cardMessage="Could not import. "+error.message}
  render()
}

// The "Add to deck" control on dictionary entries.
function deckPicker(e){
  const mine=decks.filter(d=>d.lang===e.lang)
  const inDeck=mine.some(d=>d.cards.some(c=>c.word===e.word))
  return `<select id="add-deck" aria-label="Add to deck"><option value="">${inDeck?"✓ In deck":"+ Card"}</option>${mine.map(d=>
    `<option value="${d.id}" ${d.cards.some(c=>c.word===e.word)?"disabled":""}>${escapeText(d.name)}</option>`).join("")}
    <option value="new">New ${languages[e.lang]} deck…</option></select>`
}

document.addEventListener("change",event=>{
  const t=event.target
  if(t.id==="add-deck"&&t.value&&selected){
    let deck=deckById(t.value)
    if(t.value==="new"){
      deck=createDeck(`${languages[selected.lang]} · My words`,selected.lang,
        target.value&&target.value!==selected.lang?target.value:selected.lang==="en"?"":"en",[])
    }
    addWords(deck,[selected.word])
    saveDecks()
    message=`Added ${selected.word} to ${deck.name}.`
    render()
  }else if(t.id==="deck-lang"||t.id==="deck-target"){
    localStorage.cardLang=$("#deck-lang").value
    localStorage.cardTarget=$("#deck-target").value
    if(t.id==="deck-lang")render()
    else if($("#deck-topic"))$("#deck-topic").innerHTML=topicOptions($("#deck-lang").value,$("#deck-target").value,$("#deck-topic").value)
  }else if(["deck-new","deck-repeat","deck-session"].includes(t.id)&&deckById(cardView.deckId)){
    const deck=deckById(cardView.deckId)
    if(t.id==="deck-new")deck.newPerDay=Math.max(0,Math.min(9999,Math.round(Number(t.value)||0)))
    else if(t.id==="deck-session")deck.sessionSize=Math.max(1,Math.min(9999,Math.round(Number(t.value)||20)))
    else deck.repeatMissed=t.checked
    saveDecks()
    render()
  }else if(t.id==="deck-topic"){
    cardView.topic=t.value
  }else if(t.id==="deck-import"&&t.files.length)importDeck(t.files[0])
  else if(["anki-type","anki-front","anki-back","anki-extra"].includes(t.id)&&cardView.anki){
    const a=cardView.anki, key=t.id.slice(5)
    a[key==="type"?"type":key]=Number(t.value)
    if(key==="type")ankiDefaults(a)
    render()
  }
})
document.addEventListener("click",event=>{
  const button=event.target.closest("button")
  if(!button||page!=="Cards")return
  const d=button.dataset, deck=deckById(cardView.deckId)
  if(d.deck){cardMessage="";cardView={mode:"deck",deckId:d.deck};render()}
  else if(d.deckBuild){cardView.build=d.deckBuild;render()}
  else if(d.grade!==undefined&&deck)grade(deck,Number(d.grade))
  else if(d.choice!==undefined&&deck)choose(deck,Number(d.choice))
  else if(d.cardRemove!==undefined&&deck){deck.cards.splice(Number(d.cardRemove),1);saveDecks();render()}
  else if(d.cardLook!==undefined&&deck){
    input.value=deck.cards[Number(d.cardLook)].word
    page="Dictionary"
    setPair(deck.lang,deck.target)
  }else if(d.deckAction){
    const action=d.deckAction
    if(action==="home"){cardMessage="";cardView={mode:"home"};render()}
    else if(action==="create")buildDeck()
    else if(action==="anki-import")importAnki()
    else if(!deck)return
    else if(action==="study"){cardView={mode:"study",deckId:deck.id,queue:studyQueue(deck),reviewed:0};render()}
    else if(action==="draw"){cardView={mode:"study",deckId:deck.id,queue:drawQueue(deck),reviewed:0,practice:true};render()}
    else if(action==="show"){cardView.showBack=true;render()}
    else if(action==="check")submitTyped(deck)
    else if(action==="mode"){deck.mode=d.study;saveDecks();render()}
    else if(action==="reverse"){deck.reverse=!deck.reverse;saveDecks();render()}
    else if(action==="export")exportDeck(deck)
    else if(action==="add"){
      const word=$("#card-word").value.trim()
      cardMessage=!word?"":addWords(deck,[word])?`Added ${word}.`+(hasBack(deck,word)?"":" No translation found, so the card shows definitions if available."):`${word} is already in this deck.`
      saveDecks();render()
      $("#card-word")?.focus()
    }else if(action==="delete"&&confirm(`Delete the deck ${deck.name} and its progress?`)){
      decks=decks.filter(x=>x!==deck);saveDecks();cardView={mode:"home"};cardMessage="Deck deleted.";render()
    }
  }
})
document.addEventListener("keydown",event=>{
  if(page!=="Cards"||cardView.mode!=="study")return
  const deck=deckById(cardView.deckId), v=cardView
  if(!deck||!v.queue?.length)return
  if(event.target.id==="card-typed"){
    if(event.key==="Enter"){event.preventDefault();submitTyped(deck)}
    return
  }
  if(event.target.matches("input,select,textarea"))return
  if(!v.showBack){
    if(v.ask==="flip"&&event.key===" "){event.preventDefault();v.showBack=true;render()}
    else if(v.ask==="choose"&&/^[1-4]$/.test(event.key))choose(deck,Number(event.key)-1)
  }else if(/^[1-4]$/.test(event.key))grade(deck,Number(event.key)-1)
  else if(event.key==="Enter"||event.key===" "){event.preventDefault();grade(deck,v.result??2)}
})
