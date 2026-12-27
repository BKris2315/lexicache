"use strict"
// Suggestions under a search box while typing: matching words in the dictionary, and topic titles
// and grammar terms in Grammar. One list at a time. Tap a suggestion, or use the arrow keys, Enter
// and Escape.
let suggestBox=null, suggestFor=null, suggestItems=[], suggestActive=-1

function closeSuggestions(){
  suggestBox?.remove()
  if(suggestFor){suggestFor.setAttribute("aria-expanded","false");suggestFor.removeAttribute("aria-activedescendant")}
  suggestBox=suggestFor=null;suggestItems=[];suggestActive=-1
}
// items: [{html: the label, already escaped and marked; hint: plain text; choose()}]
function showSuggestions(field,items){
  if(!items.length||document.activeElement!==field){closeSuggestions();return}
  if(suggestFor!==field||!suggestBox?.isConnected)closeSuggestions()
  if(!suggestBox){
    suggestBox=document.createElement("div")
    suggestBox.className="suggestions"
    suggestBox.id="suggestions"
    suggestBox.setAttribute("role","listbox")
    // The field keeps its focus, and the phone its keyboard, while a suggestion is tapped.
    suggestBox.addEventListener("pointerdown",event=>event.preventDefault())
    suggestBox.addEventListener("mousedown",event=>event.preventDefault())
    suggestBox.addEventListener("click",event=>{
      const option=event.target.closest("[role=option]")
      if(option)chooseSuggestion(+option.dataset.i)
    })
    // The field's parent is positioned, so the list opens right under the field.
    field.parentElement.append(suggestBox)
  }
  suggestFor=field
  Object.entries({role:"combobox","aria-controls":"suggestions","aria-autocomplete":"list","aria-expanded":"true"}).forEach(([k,v])=>field.setAttribute(k,v))
  field.removeAttribute("aria-activedescendant")
  suggestItems=items;suggestActive=-1
  suggestBox.innerHTML=items.map((s,i)=>`<div role="option" id="suggestion-${i}" data-i="${i}" aria-selected="false"><span>${s.html}</span>${s.hint?`<small>${escapeText(s.hint)}</small>`:""}</div>`).join("")
}
function chooseSuggestion(i){
  const item=suggestItems[i]
  closeSuggestions()
  item?.choose()
}
function moveSuggestion(step){
  const n=suggestItems.length
  // -1 is the field itself, so the user can step back to what they typed.
  suggestActive=suggestActive+step<-1?n-1:suggestActive+step>=n?-1:suggestActive+step
  suggestBox.querySelectorAll("[role=option]").forEach((o,i)=>o.setAttribute("aria-selected",String(i===suggestActive)))
  const active=suggestBox.querySelector(`#suggestion-${suggestActive}`)
  if(active){suggestFor.setAttribute("aria-activedescendant",active.id);active.scrollIntoView({block:"nearest"})}
  else suggestFor.removeAttribute("aria-activedescendant")
}
// Capture phase: these keys belong to the list while it is open, before the field's own handlers.
document.addEventListener("keydown",event=>{
  if(!suggestBox||event.target!==suggestFor)return
  if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();moveSuggestion(event.key==="ArrowDown"?1:-1)}
  else if(event.key==="Enter"&&suggestActive>=0){event.preventDefault();event.stopImmediatePropagation();chooseSuggestion(suggestActive)}
  else if(event.key==="Escape"){event.preventDefault();event.stopImmediatePropagation();closeSuggestions()}
},true)
document.addEventListener("focusout",event=>{if(event.target===suggestFor)closeSuggestions()})

// The matched start of a suggestion, marked like search results.
const markStart=(text,query)=>highlight(text,searchTerms(query).slice(-1))

// ----- Dictionary: the first matching words -----
function suggestWords(){
  const raw=input.value.trim(), q=fold(raw)
  if(!q||!["Dictionary","Saved"].includes(page))return closeSuggestions()
  const seen=new Set(), found=[]
  for(const e of matches){
    // Words that start with the query, or one of whose forms does.
    if(!e.terms.some(t=>t.startsWith(q)))continue
    const key=e.lang+"|"+e.word
    if(!seen.has(key)){seen.add(key);found.push(e)}
  }
  // Like a phone keyboard: the word itself, then single words before phrases, short before long,
  // and words with definitions before bare translations.
  const score=e=>[fold(e.word)===q?0:1,/[\s(\/]/.test(e.word)?1:0,e.pos==="translation"?1:0,e.word.length]
  const order=(a,b)=>{const x=score(a),y=score(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];return a.word.localeCompare(b.word)}
  const items=found.sort(order).slice(0,8).map(e=>({html:markStart(e.word,raw),hint:`${e.lang.toUpperCase()} · ${e.pos}`,choose:()=>{
    input.value=e.word
    search()
    selected=matches.find(m=>m.lang===e.lang&&m.word===e.word)||selected
    tab="Meanings"
    render()
    input.blur()
  }}))
  // A single suggestion that is exactly what was typed adds nothing.
  if(items.length===1&&fold(found[0].word)===q)return closeSuggestions()
  showSuggestions(input,items)
}

// ----- Grammar: topic titles, then terms from the lessons -----
const grammarVocabulary=new Map()
function grammarWords(lang,source){
  const key=[lang,source,grammarPacks.length].join("|")
  if(grammarVocabulary.has(key))return grammarVocabulary.get(key)
  const lessons=grammarLessons(lang,source), terms=new Map()
  const add=(text,weight)=>{
    for(const word of String(text||"").replaceAll("**","").match(/\p{L}[\p{L}'-]*\p{L}/gu)||[]){
      if(word.length<3)continue
      const folded=foldText(word), term=terms.get(folded)
      if(term)term.count+=weight
      else terms.set(folded,{word,folded,count:weight})
    }
  }
  for(const l of lessons){
    add(l.title,3);add(l.category,2)
    for(const s of l.sections||[]){
      add(s.heading,2)
      if(s.table)add(s.table.head.join(" "),2)
      // Bold words are the forms and key words a lesson points out.
      for(const part of [s.text,...(s.table?.rows.flat()||[]),...(s.examples||[]).map(e=>e[0])])
        for(const [,bold] of String(part||"").matchAll(/\*\*(.+?)\*\*/g))add(bold,1)
    }
  }
  const words={topics:lessons.map(l=>({lesson:l,folded:foldText(l.title)})),terms:[...terms.values()].sort((a,b)=>b.count-a.count||a.word.length-b.word.length)}
  grammarVocabulary.set(key,words)
  return words
}
function suggestGrammar(field){
  const query=field.value, terms=searchTerms(query)
  if(!terms.length)return closeSuggestions()
  const last=terms.at(-1), {topics,terms:vocabulary}=grammarWords(grammarLang,$("#grammar-source")?.value||"all")
  const startsWord=(folded,t)=>folded.split(/[^\p{L}]+/u).some(w=>w.startsWith(t))
  const titles=topics.filter(t=>terms.every(q=>startsWord(t.folded,q))).slice(0,4)
  const words=vocabulary.filter(t=>t.folded.startsWith(last)&&t.folded!==last).slice(0,8-titles.length)
  showSuggestions(field,[
    ...titles.map(({lesson})=>({html:highlight(lesson.title,terms),hint:`topic · ${lesson.level}`,choose:()=>{
      setGrammarQuery(lesson.title)
      const card=[...document.querySelectorAll("#grammar-results .lesson")].find(c=>c.querySelector(".lesson-title").textContent===lesson.title)
      if(card){card.open=true;card.scrollIntoView({block:"start",behavior:"smooth"})}
      field.blur()
    }})),
    ...words.map(t=>({html:markStart(t.word,last),hint:"",choose:()=>{
      setGrammarQuery(searchTerms(query).length>1?replaceLastWord(query,t.word):t.word)
      field.blur()
    }}))
  ])
}
// "subjunctive konj" → "subjunctive Konjunktiv"
const replaceLastWord=(query,word)=>query.replace(/\S+\s*$/u,word)
