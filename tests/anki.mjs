// Checks the Anki package reader in app/anki.js against tests/fixtures.
import assert from "assert/strict"
import fs from "fs"
import vm from "vm"

const context={console,TextDecoder,DataView,Uint8Array,ArrayBuffer,Error,assertPack:(c,m)=>{if(!c)throw Error(m)}}
context.self=context
vm.createContext(context)
for(const file of ["app/vendor/fflate.js","app/vendor/fzstd.js","app/anki.js"])vm.runInContext(fs.readFileSync(file,"utf8"),context)
// Values from the vm context have their own Array prototype; compare plain copies.
const plain=v=>JSON.parse(JSON.stringify(v))
const read=name=>plain(vm.runInContext("readApkg",context)(new Uint8Array(fs.readFileSync("tests/fixtures/"+name))))

const classic=read("mini.apkg")
assert.deepEqual(classic.decks,["Spanish::Mini"])
assert.equal(classic.types.length,1)
assert.deepEqual(classic.types[0].fields,["Word","Meaning","Example"])
assert.equal(classic.notes.length,4)
assert.deepEqual(classic.notes[0].fields,["perro","dog","El perro ladra."])
assert.equal(classic.notes[3].fields[1].length,6005,"overflow pages")

const modern=read("mini21b.apkg")
assert.deepEqual(modern.decks,["German::Mini"])
assert.deepEqual(modern.types[0].fields,["Source Text","Target Text","Notes"])
assert.equal(modern.types[0].count,4)
assert.equal(modern.notes[1].fields[1],"gato")

const guess=vm.runInContext("guessFields",context)
context.ankiText=t=>String(t)
assert.deepEqual(plain(guess(["Word","Meaning","Example"],classic.notes.map(n=>n.fields))),[0,1])
assert.deepEqual(plain(guess(["Source Text","Target Text","Notes"],modern.notes.map(n=>n.fields))),[1,0])
assert.throws(()=>vm.runInContext("readApkg",context)(new Uint8Array(fs.readFileSync("tests/fixtures/../anki.mjs"))))
console.log("Anki package checks passed")
