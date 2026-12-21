const version="lexicache-shell-v12"
const shell=["./","index.html","style.css","app.js","formats.js","settings.js","vendor/fflate.js","vendor/sax.js","resources.js","starter.js","grammar.js","guide.js","catalog.js","icon.svg","trail.svg","manifest.webmanifest","icon-192.png","icon-512.png"]
shell.push("packs/PACKS.md","packs/lexicache.schema.json","sources/GPL-2.txt","sources/build_translations.py","sources/eng-hun.tar.xz","sources/hun-eng.tar.xz")
const codes=["de","en","es","hu"]
for(const lang of codes){
  shell.push("packs/grammar-"+lang+".json","packs/thesaurus-"+lang+".json")
  for(const other of codes)if(lang!==other)shell.push("packs/"+lang+"-"+other+".json")
}
self.addEventListener("install",event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(shell))))
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(
  keys.filter(k=>(k.startsWith("lexicache-shell-")||k.startsWith("folio-shell-"))&&k!==version).map(k=>caches.delete(k))
))))
self.addEventListener("fetch",event=>{
  if(event.request.method==="GET"&&shell.some(path=>new URL(path,self.registration.scope).href===event.request.url))
    event.respondWith(caches.open(version).then(cache=>cache.match(event.request)).then(hit=>hit||fetch(event.request)))
})
