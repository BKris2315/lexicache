// Downloadable resources use plain JSON. Imported strings are always rendered as text.
// Languages are open-ended. Any ISO 639 code (optionally with a region or script, e.g.
// pt-BR) is accepted; the four below ship with LexiCache.
const BUILTIN=["en","es","de","hu"]
let codes=[...BUILTIN]
const isLang=value=>typeof value==="string"&&/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(value)
// ISO 639-1 codes, for choosing the language of an imported file.
const ISO_CODES=("aa ab af ak am an ar as av ay az ba be bg bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu").split(" ")
// ISO 639-2/3 codes that have an ISO 639-1 equivalent, e.g. FreeDict's "hun" is "hu".
const ISO3=Object.fromEntries("aar:aa abk:ab afr:af aka:ak alb:sq amh:am ara:ar arg:an arm:hy asm:as ava:av ave:ae aym:ay aze:az bak:ba bam:bm baq:eu bel:be ben:bn bis:bi bod:bo bos:bs bre:br bul:bg bur:my cat:ca ces:cs cha:ch che:ce chi:zh chu:cu chv:cv cor:kw cos:co cre:cr cym:cy cze:cs dan:da deu:de div:dv dut:nl dzo:dz ell:el eng:en epo:eo est:et eus:eu ewe:ee fao:fo fas:fa fij:fj fin:fi fra:fr fre:fr fry:fy ful:ff geo:ka ger:de gla:gd gle:ga glg:gl glv:gv gre:el grn:gn guj:gu hat:ht hau:ha hbs:sh heb:he her:hz hin:hi hmo:ho hrv:hr hun:hu hye:hy ibo:ig ice:is ido:io iii:ii iku:iu ile:ie ina:ia ind:id ipk:ik isl:is ita:it jav:jv jpn:ja kal:kl kan:kn kas:ks kat:ka kau:kr kaz:kk khm:km kik:ki kin:rw kir:ky kom:kv kon:kg kor:ko kua:kj kur:ku lao:lo lat:la lav:lv lim:li lin:ln lit:lt ltz:lb lub:lu lug:lg mac:mk mah:mh mal:ml mao:mi mar:mr may:ms mkd:mk mlg:mg mlt:mt mon:mn mri:mi msa:ms mya:my nau:na nav:nv nbl:nr nde:nd ndo:ng nep:ne nld:nl nno:nn nob:nb nor:no nya:ny oci:oc oji:oj ori:or orm:om oss:os pan:pa per:fa pli:pi pol:pl por:pt pus:ps que:qu roh:rm ron:ro rum:ro run:rn rus:ru sag:sg san:sa sin:si slk:sk slo:sk slv:sl sme:se smo:sm sna:sn snd:sd som:so sot:st spa:es sqi:sq srd:sc srp:sr ssw:ss sun:su swa:sw swe:sv tah:ty tam:ta tat:tt tel:te tgk:tg tgl:tl tha:th tib:bo tir:ti ton:to tsn:tn tso:ts tuk:tk tur:tr twi:tw uig:ug ukr:uk urd:ur uzb:uz ven:ve vie:vi vol:vo wel:cy wln:wa wol:wo xho:xh yid:yi yor:yo zha:za zho:zh zul:zu swh:sw".split(" ").map(p=>p.split(":")))
const toLang=code=>ISO3[code]||code
const languageNames={es:"Spanish",en:"English",de:"German",hu:"Hungarian"}
let displayNames=null
try{displayNames=new Intl.DisplayNames(["en"],{type:"language"})}catch{}
function langName(code){
  if(Object.hasOwn(languageNames,code))return languageNames[code]
  try{const name=displayNames?.of(code);if(name&&name!==code)return name}catch{}
  return code.toUpperCase()
}
// Every language code, named, sorted by name; the current one first if it is unusual.
function languageOptions(selected,extra=""){
  const list=[...new Set([...codes,...ISO_CODES,...(isLang(selected)?[selected]:[])])]
    .map(c=>[c,langName(c)]).sort((a,b)=>a[1].localeCompare(b[1]))
  return extra+list.map(([c,n])=>`<option value="${c}" ${c===selected?"selected":""}>${escapeText(n)}</option>`).join("")
}
// Built-in files are listed in packs/index.json; older builds fall back to this list.
let resources=BUILTIN.flatMap(lang=>[
  "grammar-"+lang,"thesaurus-"+lang,"topics-"+lang,...BUILTIN.filter(t=>t!==lang).map(t=>lang+"-"+t)
])
const builtin=new Map()
const failedResources=[]
let resourcesReady=false, additions=[], translationPacks=[], grammarPacks=[], thesaurusPacks=[], topicPacks=[]
// Meaning table: senses-en holds one row per meaning; senses-<lang> lists each language's words per row.
let senseRows=null, senseLangs=new Map(), senseIndex=new Map(), senseEdition=null
let prefixes={}
const isText=value=>typeof value==="string" && value.trim().length>0
const isLink=value=>isText(value) && /^https:\/\/[a-z0-9.-]+\//i.test(value) && !/[\s<>"']/.test(value)
const isRecord=value=>value!==null && typeof value==="object" && !Array.isArray(value)

function validateResource(p){
  if(!isRecord(p)||p.version!==2||!isLang(p.lang)||!isText(p.source)||!isText(p.license))throw Error("Invalid metadata")
  if(p.kind==="translations"){
    if(!isLang(p.target)||p.lang===p.target||(p.url!==null&&!isLink(p.url))||!isRecord(p.entries))throw Error("Invalid pair")
    const keys=Object.keys(p.entries)
    if(!keys.length||keys.length>200000)throw Error("Invalid number of headwords")
    for(const word of keys){
      const terms=p.entries[word]
      if(!isText(word)||word.includes("\0")||!Array.isArray(terms)||!terms.length||!terms.every(isText))throw Error("Invalid translations")
    }
  }else if(p.kind==="thesaurus"){
    if((p.url!==null&&!isLink(p.url))||!isRecord(p.entries))throw Error("Invalid thesaurus")
    const keys=Object.keys(p.entries)
    if(!keys.length||keys.length>200000)throw Error("Invalid number of headwords")
    const terms=list=>list===undefined||(Array.isArray(list)&&list.length>0&&list.every(isText))
    for(const word of keys){
      const groups=p.entries[word]
      if(!isText(word)||word.includes("\0")||!Array.isArray(groups)||!groups.length)throw Error("Invalid thesaurus entry")
      for(const g of groups){
        if(!isRecord(g)||!isText(g.pos)||(g.sense!==undefined&&!isText(g.sense))||
           !terms(g.synonyms)||!terms(g.antonyms)||!(g.synonyms||g.antonyms))throw Error("Invalid thesaurus group")
      }
    }
  }else if(p.kind==="topics"){
    if((p.url!==null&&!isLink(p.url))||!isRecord(p.entries))throw Error("Invalid topics")
    const topics=Object.keys(p.entries)
    if(!topics.length||topics.length>500)throw Error("Invalid number of topics")
    for(const topic of topics){
      const words=p.entries[topic]
      if(!isText(topic)||!Array.isArray(words)||!words.length||words.length>5000||!words.every(isText))throw Error("Invalid topic")
    }
  }else if(p.kind==="senses"){
    if((p.url!==null&&!isLink(p.url))||!isText(p.edition))throw Error("Invalid meaning table")
    if(p.lang==="en"&&Array.isArray(p.rows)){
      if(!p.rows.length||p.rows.length>500000||!p.rows.every(r=>Array.isArray(r)&&r.length===3&&isText(r[0])&&r.every(x=>typeof x==="string")))throw Error("Invalid meaning rows")
    }else{
      if(!isRecord(p.rows))throw Error("Invalid meaning table")
      for(const [id,terms] of Object.entries(p.rows))
        if(!/^\d+$/.test(id)||!Array.isArray(terms)||!terms.length||!terms.every(isText))throw Error("Invalid meaning row")
      if(p.roman!==undefined&&(!isRecord(p.roman)||!Object.values(p.roman).every(isText)))throw Error("Invalid transliterations")
    }
  }else if(p.kind==="grammar"){
    if(!Array.isArray(p.lessons)||!p.lessons.length||p.lessons.length>1000)throw Error("Invalid lesson count")
    if(p.title!==undefined&&!isText(p.title))throw Error("Invalid title")
    for(const l of p.lessons)if(!validLesson(l))throw Error("Invalid lesson")
  }else throw Error("Unknown kind")
  return p
}

async function loadResources(){
  try{
    const list=JSON.parse(await (await readPack("packs/index.json")).text()).resources
    if(Array.isArray(list)&&list.every(id=>/^[a-z0-9-]+$/.test(id)))resources=list
  }catch{}
  // Limit concurrent reads to avoid buffering the entire catalog as text.
  const queue=[...resources]
  async function worker(){
    while(queue.length){
      const id=queue.shift()
      try{
        const blob=await readPack("packs/"+id+".json")
        const p=validateResource(JSON.parse(await blob.text()))
        p.id=id
        builtin.set(id,p)
      }catch{failedResources.push(id)}
    }
  }
  await Promise.all([worker(),worker()])
  resourcesReady=true
  indexResources()
  if(page!=="Settings")search(false)
}

// Hepburn romaji for words written only in kana; null when kanji (or anything else) appears.
const KANA=(()=>{
  const rows="a i u e o|ka ki ku ke ko|sa shi su se so|ta chi tsu te to|na ni nu ne no|ha hi fu he ho|ma mi mu me mo|ya  yu  yo|ra ri ru re ro|wa   wo|ga gi gu ge go|za ji zu ze zo|da ji zu de do|ba bi bu be bo|pa pi pu pe po"
  const hira="あいうえお|かきくけこ|さしすせそ|たちつてと|なにぬねの|はひふへほ|まみむめも|や゛ゆ゛よ|らりるれろ|わ゛゛゛を|がぎぐげご|ざじずぜぞ|だぢづでど|ばびぶべぼ|ぱぴぷぺぽ"
  const map={}
  hira.split("|").forEach((r,i)=>{const sy=rows.split("|")[i].split(" ");[...r].forEach((k,j)=>{if(k!=="゛"&&sy[j])map[k]=sy[j]})})
  Object.assign(map,{"ん":"n","ゃ":"ya","ゅ":"yu","ょ":"yo","ぁ":"a","ぃ":"i","ぅ":"u","ぇ":"e","ぉ":"o","ゔ":"vu","ゐ":"i","ゑ":"e"})
  return map
})()
const KANA_PAIRS={"てぃ":"ti","でぃ":"di","でゅ":"dyu","ふぁ":"fa","ふぃ":"fi","ふぇ":"fe","ふぉ":"fo","うぃ":"wi","うぇ":"we","うぉ":"wo",
  "しぇ":"she","じぇ":"je","ちぇ":"che","ゔぁ":"va","ゔぃ":"vi","ゔぇ":"ve","ゔぉ":"vo","とぅ":"tu","どぅ":"du","つぁ":"tsa"}
function romaji(text){
  // Katakana to hiragana first: the tables are written once.
  const kana=String(text).replace(/[\u30a1-\u30f6]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x60))
  if(!/^[\u3041-\u3096\u30fc\s・ー]+$/.test(kana)||!/[\u3041-\u3096]/.test(kana))return null
  let out="", double=false
  for(let i=0;i<kana.length;i++){
    const c=kana[i], pair=KANA_PAIRS[c+kana[i+1]]
    let syl
    if(c==="っ"){double=true;continue}
    if(c==="ー"){out+=out.slice(-1)==="n"?"":(out.match(/[aeiou]$/)||[""])[0];continue}
    if(c==="・"||/\s/.test(c)){out+=" ";continue}
    if(pair){syl=pair;i++}
    else if("ゃゅょ".includes(kana[i+1])&&/i$/.test(KANA[c]||"")&&KANA[c]!=="i"){
      const base=KANA[c].slice(0,-1), y=KANA[kana[i+1]]
      syl=/(sh|ch|j)$/.test(base)?base+y.slice(1):base+y
      i++
    }else syl=KANA[c]
    if(!syl)return null
    if(double){out+=syl.startsWith("ch")?"t":syl[0];double=false}
    if(out.endsWith("n")&&kana[i-1]==="ん"&&/^[aeiouy]/.test(syl))out+="'"
    out+=syl
  }
  return out.trim()||null
}
// The word an English translation stands for: "to write, wrote, written" is "write".
function englishHead(term){
  const t=String(term).replace(/\s+/g," ").trim()
  const parts=t.match(/^to ([A-Za-z][A-Za-z' -]*?)(?:, [A-Za-z']+){1,2}$/)
  if(parts)return parts[1]
  return /^to /.test(t)&&t.split(" ").length<=3?t.slice(3):t
}
// Comparable form of a term: case, accents, "to " and principal parts ignored.
const termKey=term=>fold(englishHead(term))
// A pack read the other way round: "house → ház" also answers "ház → house".
function reversed(p){
  const entries=Object.create(null)
  const head=p.target==="en"?englishHead:t=>String(t).trim()
  for(const [word,terms] of Object.entries(p.entries))for(const term of terms){
    const key=head(term)
    if(key)(entries[key]??=[]).push(word)
  }
  for(const key of Object.keys(entries))entries[key]=[...new Set(entries[key])]
  return {version:2,kind:"translations",lang:p.target,target:p.lang,source:p.source+" · reversed",license:p.license,url:p.url,entries,reversed:true}
}

function indexResources(){
  const all=[...resources.map(id=>builtin.get(id)).filter(Boolean),...additions]
  grammarPacks=all.filter(p=>p.kind==="grammar")
  translationPacks=all.filter(p=>p.kind==="translations")
  // Installed and imported dictionaries work in both directions. Built-in pairs ship both already.
  for(const p of additions)if(p.kind==="translations"){
    // Not enumerable, so "Save JSON" exports only the original pack.
    if(!p._reversed)Object.defineProperty(p,"_reversed",{value:reversed(p)})
    translationPacks.push(p._reversed)
  }
  thesaurusPacks=all.filter(p=>p.kind==="thesaurus")
  topicPacks=all.filter(p=>p.kind==="topics")
  // Meaning tables count only when they belong to the same edition as the English rows.
  const pivot=all.find(p=>p.kind==="senses"&&p.lang==="en"&&Array.isArray(p.rows))
  senseRows=pivot?pivot.rows:null
  senseEdition=pivot?.edition||null
  senseLangs=new Map(pivot?all.filter(p=>p.kind==="senses"&&p.lang!=="en"&&p.edition===pivot.edition).map(p=>[p.lang,p]):[])
  senseIndex=new Map()
  const addSense=(lang,term,row)=>{
    if(!senseIndex.has(lang))senseIndex.set(lang,new Map())
    const map=senseIndex.get(lang), list=map.get(term)
    if(list)list.push(row);else map.set(term,[row])
  }
  if(senseRows){
    senseRows.forEach((r,i)=>addSense("en",r[0],i))
    for(const [lang,p] of senseLangs)for(const [id,terms] of Object.entries(p.rows))for(const t of terms)addSense(lang,t,Number(id))
  }
  // The language list follows the installed data: a Finnish-French file adds both.
  const found=new Set(BUILTIN)
  for(const p of all){found.add(p.lang);if(p.target)found.add(p.target)}
  if(typeof packs!=="undefined")for(const p of packs)found.add(p.lang)
  codes=[...found].filter(isLang)
  if(typeof fillLanguageSelects==="function")fillLanguageSelects()
  prefixes={}
  for(const lang of codes){
    const words=new Set()
    for(const pack of translationPacks){
      if(pack.lang===lang) for(const key of Object.keys(pack.entries)) words.add(key)
    }
    for(const term of senseIndex.get(lang)?.keys()||[])words.add(term)
    // A sorted spelling index avoids scanning hundreds of thousands of keys per keystroke.
    const keys=Array.from(words,w=>fold(w)+"\0"+w)
    // Words in other scripts can also be found by their transliteration: Japanese romaji,
    // Russian, Greek or Chinese romanizations from the meaning table.
    if(lang==="ja"||senseLangs.get(lang)?.roman)for(const w of words){const r=romanOf(lang,w);if(r&&r!==w)keys.push(fold(r)+"\0"+w)}
    prefixes[lang]=keys.sort()
  }
}

// Sources capitalize headwords differently ("English" in one, "english" in another). Use the
// exact spelling when a pack has it, otherwise its lowercase or capitalized form, so German
// "Essen" (food) and "essen" (to eat) stay apart while "English" still finds "english".
function packKey(p,word){
  if(Object.hasOwn(p.entries,word))return word
  if(!word)return null
  for(const v of [word.toLowerCase(),word[0].toUpperCase()+word.slice(1)])
    if(v!==word&&Object.hasOwn(p.entries,v))return v
  return null
}
const hasHeadword=(p,word)=>packKey(p,word)!==null
// Meaning rows a word belongs to, with the same case tolerance as dictionary lookups.
function senseRowsFor(lang,word){
  const map=senseIndex.get(lang)
  if(!map||!word)return []
  return map.get(word)||map.get(word.toLowerCase())||map.get(word[0].toUpperCase()+word.slice(1))||[]
}
// Transliteration of a word, e.g. Japanese 星 → hoshi, from the meaning table or kana rules.
function romanOf(lang,term){
  // Own properties only: a word such as Spanish "constructor" must not read Object.prototype.
  const map=senseLangs.get(lang)?.roman
  return (map&&Object.hasOwn(map,term)?map[term]:null)||(lang==="ja"?romaji(term):null)
}
function lookupTerms(lang,word){
  const found=new Map()
  const add=(target,t)=>{if(!found.has(target))found.set(target,new Set());found.get(target).add(t)}
  // Words that share a meaning row translate each other, in any pair of languages.
  for(const row of senseRowsFor(lang,word)){
    if(lang!=="en")add("en",senseRows[row][0])
    for(const [other,p] of senseLangs)if(other!==lang)for(const t of p.rows[row]||[])add(other,t)
  }
  for(const p of translationPacks){
    if(p.lang!==lang)continue
    const key=packKey(p,word)
    if(key===null)continue
    if(!found.has(p.target))found.set(p.target,new Set())
    for(const t of p.entries[key])found.get(p.target).add(t)
  }
  return found
}
const translatesTo=(lang,word,target)=>lookupTerms(lang,word).has(target)

function translationMatches(q,source,destination,savedOnly){
  const rows=[]
  for(const lang of codes){
    if(source&&lang!==source||lang===destination)continue
    if(savedOnly){
      for(const key of saved){
        const [code,word,pos]=JSON.parse(key)
        if(code!==lang||pos!=="translation"||!fold(word).startsWith(q))continue
        const hits=lookupTerms(lang,word)
        if(destination?hits.has(destination):hits.size)rows.push({lang,word,key,terms:[fold(word)],pos,forms:{},senses:[]})
      }
      continue
    }
    const list=prefixes[lang]||[]
    let lo=0, hi=list.length
    while(lo<hi){
      const mid=(lo+hi)>>>1
      if(list[mid]<q)lo=mid+1
      else hi=mid
    }
    let count=0
    for(let i=lo;i<list.length && list[i].startsWith(q);i++){
      const [term,word]=list[i].split("\0")
      if(count>=101 && term!==q)break
      const key=JSON.stringify([lang,word,"translation"])
      if(destination&&!translatesTo(lang,word,destination))continue
      rows.push({lang,word,key,terms:[term],pos:"translation",forms:{},senses:[]})
      count++
    }
  }
  return rows
}

function packLink(url,label){
  if(!url)return escapeText(label)
  return `<a href="${escapeText(url)}" target="_blank" rel="noopener noreferrer">${escapeText(label)} ↗</a>`
}
function translations(e){
  const blocks=[translationBlock(e)]
  if(!language.value){
    for(const lang of codes){
      if(lang===e.lang||lang===target.value)continue
      const other=lookupTerms(lang,e.word)
      if(target.value?other.has(target.value):other.size)blocks.push(translationBlock({lang,word:e.word}))
    }
  }
  return blocks.join("")
}
function translationBlock(e){
  const dest=target.value
  if(dest===e.lang)return ""
  const terms=lookupTerms(e.lang,e.word)
  const groups=codes.filter(l=>(!dest||dest===l)&&terms.has(l))
  if(!groups.length){
    if(!resourcesReady)return '<p role="status">Loading offline translations…</p>'
    return `<p class="muted">No ${dest?languages[dest]+" ":""}translation available for this spelling.</p>`
  }
  return `<section class="translations"><h2>${language.value?"Translations":"From "+languages[e.lang]}</h2>
    <small>All translations for ${escapeText(e.word)} · Choose a term to look it up</small>
    ${groups.map(lang=>{
      const sources=translationPacks.filter(p=>p.lang===e.lang&&p.target===lang&&hasHeadword(p,e.word))
      const byMeaning=senseRowsFor(e.lang,e.word).some(r=>lang==="en"||senseLangs.get(lang)?.rows[r])
      const ranked=[...terms.get(lang)].map(word=>{
        // Corroboration changes display order only. Every term comes from this pair.
        const back=lookupTerms(lang,word)
        // Back-translations count even when written "to write, wrote, written".
        const wordKey=termKey(e.word)
        let score=[...(back.get(e.lang)||[])].some(t=>termKey(t)===wordKey)?1:0
        for(const [code,alternatives] of back){
          const other=terms.get(code)
          if(!other)continue
          for(const alternative of alternatives){
            if(other.has(alternative)){score++;break}
          }
        }
        return {word,score}
      }).sort((a,b)=>b.score-a.score)
      const termsHtml=ranked.map(item=>item.word).map(w=>{
        const r=romanOf(lang,w)
        return `<button data-translation="${lang}" data-origin="${e.lang}" data-term="${escapeText(w).replaceAll('"',"&quot;")}" lang="${lang}">${escapeText(w)}${r?` <small lang="ja-Latn">${escapeText(r)}</small>`:""}</button>`
      }).join("")
      return `<div class="translation-group"><strong>${languages[lang]}${speakButton(ranked.map(item=>item.word).join(", "),lang,"Listen to the "+languages[lang]+" translations")}</strong><div class="terms">${termsHtml}</div>
        <small>${[...sources.map(p=>packLink(p.url,p.source)+" · "+escapeText(p.license)),
          ...(byMeaning?[`<a href="#by-meaning" class="meaning-link">Wiktionary meanings ↓</a> · CC BY-SA 4.0`]:[])].join(" · ")}</small></div>`
    }).join("")}</section>`
}

function lookupThesaurus(lang,word){
  const found=[]
  for(const p of thesaurusPacks){
    const key=p.lang===lang?packKey(p,word):null
    if(key!==null)for(const g of p.entries[key])found.push({...g,pack:p})
  }
  return found
}
function thesaurus(e){
  const all=lookupThesaurus(e.lang,e.word)
  if(!all.length)return ""
  // Show the groups for this part of speech. Translation-only rows have none, so show every group.
  const same=all.filter(g=>g.pos===e.pos)
  const groups=same.length?same:all
  const chips=(words,kind)=>words?`<div class="terms ${kind}"><span class="muted">${kind==="synonyms"?"Similar":"Opposite"}</span>${
    words.map(w=>`<button data-synonym="${e.lang}" lang="${e.lang}">${escapeText(w)}</button>`).join("")}</div>`:""
  const packs=[...new Set(groups.map(g=>g.pack))]
  return `<section class="thesaurus"><h2>Synonyms and antonyms</h2>
    ${groups.map(g=>`<div class="thesaurus-group">
      <small>${same.length?"":`<span class="pill">${escapeText(g.pos)}</span> `}${g.sense?escapeText(g.sense):"General"}</small>
      ${chips(g.synonyms,"synonyms")}${chips(g.antonyms,"antonyms")}</div>`).join("")}
    <small>${packs.map(p=>packLink(p.url,p.source)+" · "+escapeText(p.license)).join(" · ")}</small></section>`
}

// A lesson has a summary and either sections (headed text, tables and examples) or the older
// example and step-by-step detail.
const isString=value=>typeof value==="string"
const validTable=t=>isRecord(t)&&Array.isArray(t.head)&&t.head.length>=1&&t.head.length<=10&&t.head.every(isString)&&
  Array.isArray(t.rows)&&t.rows.length>=1&&t.rows.length<=200&&t.rows.every(r=>Array.isArray(r)&&r.length===t.head.length&&r.every(isString))&&
  (t.caption===undefined||isText(t.caption))
const validSection=s=>isRecord(s)&&isText(s.heading)&&(s.text!==undefined||s.table!==undefined||s.examples!==undefined)&&
  (s.text===undefined||isText(s.text))&&(s.table===undefined||validTable(s.table))&&
  (s.examples===undefined||Array.isArray(s.examples)&&s.examples.length<=20&&s.examples.every(e=>Array.isArray(e)&&e.length===2&&isText(e[0])&&isString(e[1])))
function validLesson(l){
  if(!isRecord(l)||!levels.includes(l.level)||!isText(l.title)||!isText(l.summary))return false
  if(l.category!==undefined&&!isText(l.category)||l.original!==undefined&&typeof l.original!=="boolean")return false
  // A source link is required, except for a lesson written for the pack itself.
  if(l.url===undefined?l.original!==true:!isLink(l.url))return false
  if(l.sections!==undefined)return Array.isArray(l.sections)&&l.sections.length>=1&&l.sections.length<=30&&l.sections.every(validSection)&&
    (l.example===undefined||isText(l.example))&&(l.detail===undefined||isText(l.detail))&&(l.translation===undefined||isString(l.translation))
  return isText(l.example)&&isText(l.detail)&&isString(l.translation)
}
// A grammar pack's key and display name: imports are keyed by file name, built-ins by id.
const grammarKey=p=>p.id||p.name||p.source
const grammarTitle=p=>p.title||p.source
// The meaning rows of a word: one per Wiktionary sense, with that sense's words in each language.
function meaningSection(e){
  const rows=senseRowsFor(e.lang,e.word)
  if(!rows.length)return ""
  const dest=target.value
  const langs=["en",...senseLangs.keys()].filter(l=>l!==e.lang&&(!dest||dest===l))
  const groups=rows.map(row=>{
    const [head,pos,gloss]=senseRows[row]
    const cells=langs.map(l=>{
      const words=l==="en"?[head]:senseLangs.get(l).rows[row]||[]
      if(!words.length)return ""
      return `<div class="terms"><span class="muted">${escapeText(languages[l])}</span>${words.map(w=>{
        const r=romanOf(l,w)
        return `<button data-translation="${l}" data-origin="${e.lang}" data-term="${escapeText(w).replaceAll('"',"&quot;")}" lang="${l}">${escapeText(w)}${r?` <small>${escapeText(r)}</small>`:""}</button>`
      }).join("")}</div>`
    }).join("")
    return cells?`<div class="thesaurus-group"><small>${escapeText(pos)} · ${escapeText(gloss||head)}</small>${cells}</div>`:""
  }).filter(Boolean)
  if(!groups.length)return ""
  return `<section class="thesaurus" id="by-meaning"><h2>By meaning</h2>
    <small>Each group is one sense of the English word${e.lang==="en"?"":" it shares"}; its words in other languages mean the same thing.</small>
    ${groups.slice(0,12).join("")}
    <small>${packLink(URL_SENSES,"English Wiktionary translation tables via Kaikki")} · CC BY-SA 4.0</small></section>`
}
const URL_SENSES="https://kaikki.org/dictionary/English/"

// Every lesson for a language from the chosen source: one lesson pack, or all of them with the
// LexiCache guide first.
function grammarLessons(lang,source="all"){
  const out=[]
  const packs=[...grammarPacks].sort((a,b)=>(grammarTitle(b)==="LexiCache guide")-(grammarTitle(a)==="LexiCache guide"))
  for(const p of packs)if(p.lang===lang&&(source==="all"||source===grammarKey(p)))
    for(const l of p.lessons)out.push({...l,pack:p})
  return out
}
// Search ignores case and accents: "pret" finds "Pretérito", "konnen" finds "können".
// Unlike fold() in app.js it keeps spaces, so highlight() can map each character back.
const foldText=text=>text.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase()
const searchTerms=query=>[...new Set(foldText(query).split(/\s+/).filter(Boolean))]
// All the text inside a lesson, below its title.
function lessonBody(l){
  const parts=[l.category,l.summary,l.example,l.translation,l.detail]
  for(const s of l.sections||[])parts.push(s.heading,s.text,...(s.table?[...s.table.head,...s.table.rows.flat(),s.table.caption]:[]),...(s.examples||[]).flat())
  return parts.filter(Boolean).join("\n").replaceAll("**","")
}
const foldedMatch=(text,terms)=>{const f=foldText(text);return terms.every(t=>f.includes(t))}
const lessonMatches=(l,terms)=>foldedMatch(l.title+"\n"+lessonBody(l),terms)
// Escapes text, marks every search term in it, and turns **bold** into <strong>.
function highlight(text,terms=[]){
  text=String(text||"")
  // The folded text, and for each of its characters the position it came from. ** is skipped so a
  // search finds words with a bold ending, such as mach**e**.
  let folded="";const from=[]
  for(let i=0;i<text.length;i++){
    if(text.startsWith("**",i)){i++;continue}
    const f=foldText(text[i]);folded+=f;for(let k=0;k<f.length;k++)from.push(i)
  }
  const marked=new Array(text.length).fill(false)
  for(const t of terms)for(let at=folded.indexOf(t);at>=0;at=folded.indexOf(t,at+1))
    for(let k=at;k<at+t.length;k++)marked[from[k]]=true
  let html="",open=false
  for(let i=0;i<text.length;i++){
    const bold=text.startsWith("**",i)
    if((bold?false:marked[i])!==open){html+=open?"</mark>":"<mark>";open=!open}
    if(bold){html+="**";i++;continue}
    html+=escapeText(text[i])
  }
  if(open)html+="</mark>"
  return html.replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>")
}
// Paragraphs at each line break; lines that start with "• " become a list.
function richText(text,terms){
  const out=[];let items=[]
  const flush=()=>{if(items.length)out.push(`<ul>${items.join("")}</ul>`);items=[]}
  for(const line of String(text).split("\n")){
    if(line.startsWith("• "))items.push(`<li>${highlight(line.slice(2),terms)}</li>`)
    else{flush();if(line.trim())out.push(`<p>${highlight(line,terms)}</p>`)}
  }
  flush()
  return out.join("")
}
function lessonTable(t,terms){
  const cell=(c,tag,attr="")=>`<${tag}${attr}>${highlight(c,terms)}</${tag}>`
  return `<div class="table-scroll"><table class="grammar-table"><thead><tr>${t.head.map(c=>cell(c,"th",' scope="col"')).join("")}</tr></thead>
    <tbody>${t.rows.map(r=>`<tr>${r.map((c,i)=>i?cell(c,"td"):cell(c,"th",' scope="row"')).join("")}</tr>`).join("")}</tbody></table></div>
    ${t.caption?`<p class="table-caption">${highlight(t.caption,terms)}</p>`:""}`
}
const lessonExample=([phrase,translation],terms)=>example([highlight(phrase,terms),highlight(translation,terms)])
// One lesson, closed until tapped. While searching it opens when the match is inside it.
function lessonCard(lesson,terms=[]){
  const h=text=>highlight(text,terms)
  const open=terms.length&&terms.some(t=>foldText(lessonBody(lesson)).includes(t))
  const p=lesson.pack
  const sections=lesson.sections?lesson.sections.map(s=>`<section class="lesson-section"><h4>${h(s.heading)}</h4>
      ${s.text?richText(s.text,terms):""}${s.table?lessonTable(s.table,terms):""}${(s.examples||[]).map(e=>lessonExample(e,terms)).join("")}</section>`).join(""):
    lesson.detail?`<section class="lesson-section"><h4>Step by step</h4>${richText(lesson.detail,terms)}</section>`:""
  return `<details class="lesson" ${open?"open":""}><summary><span class="lesson-title">${h(lesson.title)}</span><span class="lesson-level">${lesson.level}</span></summary>
    <div class="lesson-body"><div class="lesson-summary">${richText(lesson.summary,terms)}</div>
    ${lesson.example?lessonExample([lesson.example,lesson.translation||""],terms):""}${sections}
    ${p?`<small class="lesson-credit">${escapeText(grammarTitle(p))} · ${lesson.original?`Written for LexiCache${lesson.url?` · Related: ${packLink(lesson.url,p.source)}`:""}`:`Adapted from ${packLink(lesson.url,p.source)}`} · ${escapeText(p.license)}</small>`:""}</div></details>`
}
// Groups in a fixed order: grammar categories first, then by source for lessons without one.
const CATEGORY_ORDER=["Verbs and tenses","Moods, voice and verb patterns","Pronouns","Nouns, articles and cases","Nouns and articles","Prepositions","Postpositions","Adjectives and adverbs","Sentence structure"]
function lessonGroups(lessons){
  const groups=new Map()
  for(const l of lessons){
    const key=l.category||(l.pack?grammarTitle(l.pack):"LexiCache guide")
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(l)
  }
  const rank=k=>{const i=CATEGORY_ORDER.indexOf(k);return i<0?CATEGORY_ORDER.length:i}
  return [...groups].sort((a,b)=>rank(a[0])-rank(b[0]))
}
// The levels and their lessons, or, while searching, the matching lessons of every level.
function grammarResults(lang,source,query){
  const all=grammarLessons(lang,source), terms=searchTerms(query)
  if(terms.length){
    const rank=l=>(foldedMatch(l.title,terms)?0:10)+levels.indexOf(l.level)
    const hits=all.filter(l=>lessonMatches(l,terms)).sort((a,b)=>rank(a)-rank(b))
    return `<p class="muted" role="status">${hits.length?`${hits.length===1?"1 lesson mentions":hits.length+" lessons mention"} “${escapeText(query.trim())}”.`:
      `No lessons mention “${escapeText(query.trim())}”${source==="all"?"":" in this source. Try All sources"}.`}</p>${hits.map(l=>lessonCard(l,terms)).join("")}`
  }
  const chosen=level==="all"||levels.includes(level)?level:"all"
  const here=chosen==="all"?[...all].sort((a,b)=>levels.indexOf(a.level)-levels.indexOf(b.level)):all.filter(l=>l.level===chosen)
  // Topics are grouped when they have categories, and in the all-levels view.
  const grouped=chosen==="all"||here.some(l=>l.category)
  const button=(id,label,n)=>`<button data-level="${id}" aria-pressed="${chosen===id}" class="${chosen===id?"active":""}${n?"":" empty"}">${label}<small>${n}</small></button>`
  return `<div class="levels" role="group" aria-label="Grammar level">${button("all","All",all.length)}${levels.map(l=>button(l,l,all.filter(x=>x.level===l).length)).join("")}</div>
    ${grouped?lessonGroups(here).map(([name,list])=>`<section class="grammar-group"><h3>${escapeText(name)}</h3>${list.map(l=>lessonCard(l)).join("")}</section>`).join(""):
      here.map(l=>lessonCard(l)).join("")}
    ${here.length?"":'<p class="muted">No lessons at this level in this source. Try another level or source.</p>'}`
}

function resourceList(){
  const rows=resources.map(id=>{
    const p=builtin.get(id)
    if(!p)return `<p>${escapeText(id)} · ${failedResources.includes(id)?"Unavailable":"Loading…"}</p>`
    const label=languages[p.lang]+(p.target?" → "+languages[p.target]:" "+p.kind)
    const amount=p.lessons?p.lessons.length+" lessons":p.kind==="senses"?Object.keys(p.rows).length.toLocaleString()+" meanings":
      Object.keys(p.entries).length.toLocaleString()+(p.kind==="topics"?" topics":" headwords")
    return `<div class="resource row"><div><strong>${label}</strong> · ${amount}<br><small>${p.url?packLink(p.url,p.source):escapeText(p.source)} · ${escapeText(p.license)}</small></div>
      <a download href="packs/${id}.json">Download JSON</a></div>`
  })
  return `<h2 id="included">Translations, thesaurus, topics and grammar</h2><p>Included automatically. Each dictionary direction has its own coverage. Reverse indexes list the original headwords for a translation. Thesaurus files list synonyms and antonyms by sense. Topic files supply the word card topics.</p>
    ${rows.join("")}
    <p><a download href="sources/build_translations.py">Converter</a> · <a download href="sources/GPL-2.txt">GPL 2</a> · <a download href="sources/eng-hun.tar.xz">English–Hungarian source</a> · <a download href="sources/hun-eng.tar.xz">Hungarian–English source</a></p>`
}
