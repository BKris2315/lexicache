const version="lexicache-shell-v38"
const shell=["./","index.html","style.css","app.js","formats.js","settings.js","cards.js","forms.js","sources.js","select.js","translate.js","translate-worker.js","hf-engines.js","speech.js","suggest.js","vendor/bergamot-translator.js","vendor/bergamot-translator.wasm","vendor/xz-decompress.js","vendor/fflate.js","vendor/sax.js","vendor/fzstd.js","anki.js","resources.js","starter.js","grammar.js","guide.js","catalog.js","icon.svg","trail.svg","manifest.webmanifest","icon-192.png","icon-512.png"]
shell.push("packs/PACKS.md","packs/lexicache.schema.json","sources/GPL-2.txt","sources/build_translations.py","sources/eng-hun.tar.xz","sources/hun-eng.tar.xz")
shell.push("packs/index.json")
// Built-in packs are listed in packs/index.json, so new languages need no change here.
self.addEventListener("install",event=>event.waitUntil((async()=>{
  const cache=await caches.open(version)
  let listed=[]
  try{listed=(await (await fetch("packs/index.json",{cache:"no-store"})).json()).resources.map(id=>"packs/"+id+".json")}catch{}
  await cache.addAll([...shell,...listed])
})()))
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(
  keys.filter(k=>(k.startsWith("lexicache-shell-")||k.startsWith("folio-shell-"))&&k!==version).map(k=>caches.delete(k))
))))
self.addEventListener("fetch",event=>{
  if(event.request.method==="GET"&&event.request.url.startsWith(self.registration.scope))
    event.respondWith(caches.open(version).then(cache=>cache.match(event.request)).then(hit=>hit||fetch(event.request)))
})
