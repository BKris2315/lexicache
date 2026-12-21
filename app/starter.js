const starter = [
  {word:"andar",lang:"es",pos:"verb",ipa:"/anˈdaɾ/", irregular:true,
   senses:["To walk or travel on foot.","To work or function, especially of a machine.","To be in a particular state or mood."],
   examples:[["Andamos por el bosque cada mañana.","We walk through the woods every morning."],["Mi reloj ya no anda.","My watch no longer works."],["Últimamente anda muy ocupado.","He’s been very busy lately."]],
   related:["caminar","pasear","ir"],
   forms:spanish("ando andas anda andamos andáis andan","anduve anduviste anduvo anduvimos anduvisteis anduvieron","andaba andabas andaba andábamos andabais andaban","andaré andarás andará andaremos andaréis andarán","andando","andado")},
  {word:"caminar",lang:"es",pos:"verb",senses:["To walk, especially to cover a distance."], examples:[["Caminé hasta el río.","I walked to the river."]],forms:regular("camin")},
  {word:"pasear",lang:"es",pos:"verb",senses:["To take a stroll.","To take someone or an animal out for a walk."],forms:regular("pase")},
  {word:"hablar",lang:"es",pos:"verb",senses:["To speak or talk."],forms:regular("habl")},
  {word:"ir",lang:"es",pos:"verb",irregular:true,senses:["To go from one place to another."],forms:spanish("voy vas va vamos vais van","fui fuiste fue fuimos fuisteis fueron","iba ibas iba íbamos ibais iban","iré irás irá iremos iréis irán","yendo","ido")},
  {word:"bosque",lang:"es",pos:"noun",senses:["A forest or wood. Masculine."],forms:{Plural:["bosques"]}},
  {word:"gehen",lang:"de",pos:"verb",irregular:true,senses:["To go, often on foot.","To be possible or feasible."],examples:[["Wir gingen nach Hause.","We went home."],["Das geht nicht.","That won’t work."]],forms:{
    Present:["gehe","gehst","geht","gehen","geht","gehen"],Preterite:["ging","gingst","ging","gingen","gingt","gingen"],Perfect:["bin gegangen","bist gegangen","ist gegangen","sind gegangen","seid gegangen","sind gegangen"],"Past participle":["gegangen"]}},
  {word:"Wald",lang:"de",pos:"noun",senses:["A forest. Masculine, der Wald."],forms:{Plural:["Wälder"]}},
  {word:"go",lang:"en",pos:"verb",irregular:true,senses:["To move or travel to another place.","To leave."],examples:[["We went by train."],["I have to go."]],forms:english("goes","went","gone","going")},
  {word:"run",lang:"en",pos:"verb",irregular:true,senses:["To move quickly on foot.","To manage or operate something."],examples:[["She ran for the bus."],["They run a small café."]],forms:english("runs","ran","run","running")},
  {word:"walk",lang:"en",pos:"verb",senses:["To move on foot at a steady pace."],forms:english("walks","walked","walked","walking")},
  {word:"forest",lang:"en",pos:"noun",senses:["A large area covered in trees."],forms:{Plural:["forests"]}},
  {word:"erdő",lang:"hu",pos:"noun",senses:["A forest or wood."],forms:{Plural:["erdők"]}}
]
function english(third,past,participle,ing){
  return {"Third person singular":[third],"Simple past":[past],"Past participle":[participle],"Present participle":[ing]}
}
function spanish(present,past,imperfect,future,gerund,participle){
  return {Present:present.split(" "),Preterite:past.split(" "),Imperfect:imperfect.split(" "),Future:future.split(" "),Gerund:[gerund],"Past participle":[participle]}
}
function regular(stem){
  const apply = endings => endings.split(" ").map(e=>stem+e).join(" ")
  return spanish(apply("o as a amos áis an"),apply("é aste ó amos asteis aron"),apply("aba abas aba ábamos abais aban"),apply("aré arás ará aremos aréis arán"),stem+"ando",stem+"ado")
}
starter.push(
  {word:"amor",lang:"es",pos:"noun",senses:["Love or deep affection. Masculine."],forms:{Plural:["amores"]},examples:[["Lo hizo por amor.","She did it for love."]]},
  {word:"dog",lang:"en",pos:"noun",senses:["A domesticated animal related to the wolf, often kept as a companion."],forms:{Plural:["dogs"]},examples:[["We took our dog for a walk."]]},
  {word:"water",lang:"en",pos:"noun",senses:["The clear liquid that falls as rain and fills rivers, lakes and oceans."],forms:{Plural:["waters"]},examples:[["Would you like a glass of water?"]]},
  {word:"Hallo",lang:"de",pos:"intj",senses:["Hello, an informal greeting."],forms:{},examples:[["Hallo, wie geht’s?","Hello, how are you?"]]}
)
