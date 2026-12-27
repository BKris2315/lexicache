"use strict"
// Inflection tables from Wiktionary form tags, in the spirit of a conjugation chart:
// one small table per tense (person | form) and a case × number grid for nouns.

// Rows that would mislead or clutter a learner's table.
const FORM_NOISE=new Set(["error-unrecognized-form","error-unknown-tag","combined-form","archaic","obsolete","nonstandard",
  "misspelling","pronunciation-spelling","dialectal","regional","rare","dated","alternative","proscribed","Internet",
  "abbreviation","clipping","colloquial","poetic","uncommon","literary","second-person-semantically","vos-form","with-vos",
  "table-tags","inflection-template","class","romanization","canonical","diminutive","augmentative","sometimes","emphatic"])
const PERSONS={"first-person":"1","second-person":"2","third-person":"3"}
const NUMBERS=new Set(["singular","plural"])
const CASES=["nominative","accusative","dative","genitive","instrumental","causal-final","translative","terminative",
  "essive-formal","essive-modal","inessive","superessive","adessive","illative","sublative","allative","elative","delative","ablative","vocative","locative","prepositional"]
const GENDERS=["masculine","feminine","neuter"]
const MOODS=[["indicative","Indicative"],["subjunctive","Subjunctive"],["imperative","Imperative"],["multiword-construction","Compound tenses"]]
const TENSE_ORDER=["present","imperfect","preterite","past","perfect","pluperfect","future","future-i","future-ii","conditional","subjunctive-i","subjunctive-ii","imperfect-se","negative"]
const TENSE_NAMES={present:"Present",imperfect:"Imperfect",preterite:"Preterite",past:"Past",perfect:"Perfect",pluperfect:"Pluperfect",
  future:"Future","future-i":"Future I","future-ii":"Future II",conditional:"Conditional","subjunctive-i":"Subjunctive I",
  "subjunctive-ii":"Subjunctive II","imperfect-se":"(-se form)",negative:"Negative",infinitive:"Infinitive"}
// Pronoun rows per language; other languages get neutral labels.
const PRONOUNS={
  es:{"1s":"yo","2s":"tú","3s":"él, ella, Ud.","1p":"nosotros","2p":"vosotros","3p":"ellos, Uds.",p:"plural"},
  de:{"1s":"ich","2s":"du","3s":"er, sie, es","1p":"wir","2p":"ihr","3p":"sie, Sie",p:"plural"},
  en:{"1s":"I","2s":"you","3s":"he, she, it","1p":"we","2p":"you","3p":"they",p:"we, you, they"},
  hu:{"1s":"én","2s":"te","3s":"ő","1p":"mi","2p":"ti","3p":"ők",p:"plural"}
}
const GENERIC={"1s":"1st singular","2s":"2nd singular","3s":"3rd singular","1p":"1st plural","2p":"2nd plural","3p":"3rd plural",s:"singular",p:"plural"}
const ROW_ORDER=["1s","2s","3s","s","1p","2p","3p","p"]
// Native tense names, shown under the English title.
const NATIVE={
  es:{"indicative present":"presente","imperfect indicative":"pretérito imperfecto","indicative preterite":"pretérito indefinido",
    "future indicative":"futuro","conditional indicative":"condicional","present subjunctive":"presente de subjuntivo",
    "imperfect subjunctive":"imperfecto (-ra)","imperfect imperfect-se subjunctive":"imperfecto (-se)","future subjunctive":"futuro de subjuntivo",
    "imperative":"imperativo","imperative negative":"imperativo negativo"},
  de:{"indicative present":"Präsens","indicative preterite":"Präteritum","indicative multiword-construction perfect":"Perfekt",
    "indicative multiword-construction pluperfect":"Plusquamperfekt","future future-i indicative multiword-construction":"Futur I",
    "future future-ii indicative multiword-construction":"Futur II","subjunctive subjunctive-i":"Konjunktiv I","subjunctive subjunctive-ii":"Konjunktiv II",
    "imperative":"Imperativ"}
}

function parseForms(e){
  const rows=[]
  for(const [label,words] of Object.entries(e.forms)){
    const tags=label.split(" ")
    if(tags.some(t=>FORM_NOISE.has(t)||t.startsWith("object-")||/^[A-Z]/.test(t)))continue
    // Spanish pronoun-attached infinitives and gerunds (estarme, estándote) are not separate forms.
    if(e.lang==="es"&&tags.some(t=>PERSONS[t])&&(tags.includes("infinitive")||tags.includes("gerund")))continue
    // Some extracts carry notes instead of forms; keep only word-like values.
    const clean=words.filter(w=>w&&w.split(" ").length<=4&&!/e\.g\.|^or |\bor$/.test(w))
    if(clean.length)rows.push({label,tags:new Set(tags),words:clean})
  }
  return rows
}
const personKey=tags=>{
  const p=Object.keys(PERSONS).find(t=>tags.has(t))
  const n=tags.has("plural")?"p":tags.has("singular")?"s":""
  return p?(PERSONS[p]+(n||"s")):n
}
function groupTitle(tags){
  const shown=TENSE_ORDER.filter(t=>tags.has(t)).map(t=>TENSE_NAMES[t])
  return shown.join(" ")||(tags.has("imperative")?"Affirmative":tags.has("infinitive")?"Infinitive":"Forms")
}
function nativeName(lang,tags){
  const key=[...tags].sort().join(" ")
  return NATIVE[lang]?.[key]||""
}
// "participle past" reads better as "past participle".
const WORD_ORDER=["masculine","feminine","neuter","strong","weak","mixed","nominative","genitive","dative","accusative","singular","plural",
  "present","past","perfect","future","participle","gerund","infinitive","comparative","superlative","auxiliary","predicative"]
function prettyLabel(label){
  let tags=label.split(" ").filter(t=>t!=="multiword-construction")
  if(tags.includes("future-i")||tags.includes("future-ii"))tags=tags.filter(t=>t!=="future")
  return tags.sort((a,b)=>(WORD_ORDER.indexOf(a)+1||99)-(WORD_ORDER.indexOf(b)+1||99))
    .map(t=>TENSE_NAMES[t]&&/-/.test(t)?TENSE_NAMES[t]:t.replaceAll("-"," ")).join(" ")
}
const formCell=(words,mark)=>`${mark(words[0])}${words.length>1?` <small>${words.slice(1).map(mark).join(", ")}</small>`:""}`

function inflectionTables(e,mark){
  const rows=parseForms(e)
  const used=new Set()
  const html=[]
  // Verbs: rows with a person or number and a tense or mood.
  const verbal=rows.filter(r=>!CASES.some(c=>r.tags.has(c))&&personKey(r.tags)&&
    [...r.tags].some(t=>TENSE_ORDER.includes(t)||MOODS.some(([m])=>m===t)||t==="subjunctive"))
  const groups=new Map()
  for(const r of verbal){
    const rest=[...r.tags].filter(t=>!PERSONS[t]&&!NUMBERS.has(t)&&t!=="formal"&&t!=="informal"&&t!=="with-tú").sort()
    const key=rest.join(" ")
    if(!groups.has(key))groups.set(key,{tags:new Set(rest),rows:new Map()})
    const g=groups.get(key), k=personKey(r.tags)
    if(!g.rows.has(k))g.rows.set(k,r)
  }
  const pron=PRONOUNS[e.lang]||GENERIC
  const sections=new Map(MOODS.map(([m,label])=>[m,{label,tables:[]}]).concat([["other",{label:"Tenses",tables:[]}]]))
  for(const g of groups.values()){
    if(g.rows.size<2)continue
    const mood=g.tags.has("multiword-construction")?"multiword-construction":
      MOODS.find(([m])=>g.tags.has(m))?.[0]||(g.tags.has("subjunctive-i")||g.tags.has("subjunctive-ii")?"subjunctive":"other")
    const order=TENSE_ORDER.findIndex(t=>g.tags.has(t))
    const body=ROW_ORDER.filter(k=>g.rows.has(k)).map(k=>{
      const r=g.rows.get(k); used.add(r.label)
      return `<tr><th>${escapeText(pron[k]||GENERIC[k]||k)}</th><td>${formCell(r.words,mark)}</td></tr>`
    }).join("")
    const native=nativeName(e.lang,g.tags)
    sections.get(mood).tables.push([order<0?99:order,`<section class="conj"><h3>${escapeText(groupTitle(g.tags))}${
      native?` <small lang="${e.lang}">${escapeText(native)}</small>`:""}</h3><table>${body}</table></section>`])
  }
  for(const {label,tables} of sections.values()){
    if(tables.length)html.push(`<h2 class="conj-mood">${label}</h2><div class="conj-grid">${tables.sort((a,b)=>a[0]-b[0]).map(t=>t[1]).join("")}</div>`)
  }
  // Nouns and adjectives: a case grid, one per declension type.
  const cased=rows.filter(r=>CASES.some(c=>r.tags.has(c)))
  const declensions=new Map()
  for(const r of cased){
    let rest=[...r.tags].filter(t=>!CASES.includes(t)&&!NUMBERS.has(t)&&!GENDERS.includes(t))
    if((e.formsPos||e.pos)==="noun")rest=rest.filter(t=>!["definite","indefinite","includes-article"].includes(t))
    const key=rest.sort().join(" ")
    if(!declensions.has(key))declensions.set(key,[])
    declensions.get(key).push(r)
  }
  for(const [key,list] of declensions){
    const genders=GENDERS.filter(g=>list.some(r=>r.tags.has(g)))
    const columns=genders.length?[...genders.map(g=>[g,r=>r.tags.has(g)&&!r.tags.has("plural")]),["plural",r=>r.tags.has("plural")]]:
      [["singular",r=>!r.tags.has("plural")],["plural",r=>r.tags.has("plural")]]
    const cases=CASES.filter(c=>list.some(r=>r.tags.has(c)))
    if(cases.length<2)continue
    const body=cases.map(c=>`<tr><th>${c[0].toUpperCase()+c.slice(1).replace("-"," ")}</th>${columns.map(([,match])=>{
      const r=list.find(x=>x.tags.has(c)&&match(x))
      if(r)used.add(r.label)
      return `<td>${r?formCell(r.words,mark):""}</td>`
    }).join("")}</tr>`).join("")
    const title=key.replace(/without-article/,"without article").replace(/includes-article/,"with article")||"Declension"
    html.push(`<section class="conj decl"><h3>${escapeText(title)}</h3><table><tr><th></th>${columns.map(([c])=>`<th>${c}</th>`).join("")}</tr>${body}</table></section>`)
  }
  // Possessed forms (Hungarian házam, házaim…): person rows, one or many things owned.
  const owned=rows.filter(r=>r.tags.has("possessive")&&personKey(r.tags)&&!used.has(r.label)&&!CASES.some(c=>r.tags.has(c)))
  if(owned.length>=3){
    const cols=[["possessed-single","one owned"],["possessed-many","many owned"]].filter(([t])=>owned.some(r=>r.tags.has(t)))
    const body=ROW_ORDER.filter(k=>owned.some(r=>personKey(r.tags)===k)).map(k=>`<tr><th>${escapeText(pron[k]||GENERIC[k])}</th>${cols.map(([t])=>{
      const r=owned.find(x=>personKey(x.tags)===k&&x.tags.has(t))
      if(r)used.add(r.label)
      return `<td>${r?formCell(r.words,mark):""}</td>`
    }).join("")}</tr>`).join("")
    html.push(`<section class="conj decl"><h3>Possessive</h3><table><tr><th>owner</th>${cols.map(([,l])=>`<th>${l}</th>`).join("")}</tr>${body}</table></section>`)
  }
  // Everything else: infinitive, participles, comparative, plural… Rows that differ only
  // by gender or number and share the same forms are shown once.
  const seen=new Set()
  const other=rows.filter(r=>!used.has(r.label)&&!(personKey(r.tags)&&verbal.includes(r))).filter(r=>{
    const key=[...r.tags].filter(t=>!GENDERS.includes(t)&&!NUMBERS.has(t)).sort().join(" ")+"="+r.words.join("|")
    if(seen.has(key))return false
    seen.add(key)
    return true
  })
  if(other.length)html.unshift(`<dl class="forms-key">${other.map(r=>
    `<div><dt>${escapeText(prettyLabel(r.label))}</dt><dd>${formCell(r.words,mark)}</dd></div>`).join("")}</dl>`)
  return html.join("")||'<p class="muted">No forms to show.</p>'
}

// Short description of a matched form for the banner above an entry, e.g. "present · yo".
function describeForm(e,label){
  const tags=new Set(label.split(" "))
  const k=personKey(tags)
  const who=k&&[...tags].some(t=>PERSONS[t])?(PRONOUNS[e.lang]||GENERIC)[k]:""
  const what=nativeName(e.lang,new Set([...tags].filter(t=>!PERSONS[t]&&!NUMBERS.has(t))))||groupTitle(tags)
  return what==="Forms"?prettyLabel(label):[what,who].filter(Boolean).join(" · ")
}
