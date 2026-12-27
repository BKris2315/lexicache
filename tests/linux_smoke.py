"""Run /usr/bin/python3 -m tests.linux_smoke with a display."""
import os
import tempfile
import sys

temp = tempfile.TemporaryDirectory()
os.environ["XDG_DATA_HOME"] = os.environ["XDG_CACHE_HOME"] = temp.name
if "--packaged" in sys.argv:
    import runpy
    host = runpy.run_path("dist/LexiCache/LexiCache")
    create_window, Gtk, GLib, WebKit2 = [host[k] for k in ("create_window","Gtk","GLib","WebKit2")]
else:
    from linux import create_window, Gtk, GLib, WebKit2

window, view = create_window()
assert window.get_title()=="LexiCache"
window.show_all()
result = 1
steps = iter([
    "document.title.startsWith('LexiCache') && document.querySelector('.brand').textContent==='LexiCache' ? 'ok' : 'Incorrect display name'",
    "resourcesReady ? (failedResources.length?failedResources.join(','):'ok') : 'wait'",
    """(()=>{
      const sample={de:'Haus',es:'casa',en:'house',hu:'ház'}
      for(const [src,word] of Object.entries(sample)){
        input.value=word
        for(const [dst,expected] of Object.entries(sample)){
          if(dst===src)continue
          setPair(src,dst)
          const rendered=[...document.querySelectorAll('.translations [data-translation]')]
          if(!rendered.some(b=>b.textContent===expected)||rendered.some(b=>b.dataset.translation!==dst))
            return src+' to '+dst+': '+article.innerText.slice(0,200)
        }
        setPair(src,'')
        for(const [code,words] of lookupTerms(src,word)){
          const rendered=[...document.querySelectorAll('.translations [data-translation='+code+']')].map(b=>b.textContent)
          if(rendered.length!==words.size || !rendered.every(w=>words.has(w)))return 'All '+src+' '+code
        }
      }
      setPair('','')
      if(!['en','es','de'].every(code=>document.querySelector('[data-origin=hu][data-translation='+code+']')))return 'both All'
      ;[...document.querySelectorAll('.translations [data-origin=hu][data-translation=es]')].find(b=>b.dataset.term==='casa').click()
      if(selected?.word!=='casa'||language.value!=='es')return 'translation link'
      setPair('hu','de')
      $('#swap').click()
      if(language.value!=='de'||target.value!=='hu')return 'swap failed'
      input.value='ház'
      setPair('hu','')
      return 'ok'
    })()""",
    """(()=>{
      input.value=''
      setPair('','')
      if(grammarPacks.length!==15||!['en','es','de','hu'].every(l=>grammarPacks.filter(p=>p.lang===l).length>=2)||grammarPacks.some(p=>p.lessons.length<6))return 'grammar packs '+grammarPacks.length
      return 'ok'
    })()""",
    """(()=>{
      $('#theme').click()
      if(localStorage.theme!==document.documentElement.dataset.theme) return 'theme'
      $('[data-page=Grammar]').click()
      $('details').open=true
      return 'ok'
    })()""",
    """(()=>{
      // Every language with grammar: its LexiCache guide comes first, and each level lists one topic
      // (one <details>) per lesson of all its packs.
      for(const lang of new Set(grammarPacks.map(p=>p.lang))){
        document.querySelector('[data-lang='+lang+']').click()
        if(document.querySelector('#grammar-source option:nth-child(2)')?.textContent!=='LexiCache guide')return lang+' guide not first'
        for(const lv of levels){
          document.querySelector('[data-level='+lv+']').click()
          const expected=grammarPacks.filter(p=>p.lang===lang).flatMap(p=>p.lessons.filter(l=>l.level===lv)).length
          if(document.querySelectorAll('details').length!==expected)return lang+lv+' lesson count'
        }
      }
      $('#settings').click();$('[data-page=Packs]').click()
      if(document.querySelectorAll('a[download][href^="packs/"]').length!==45)return 'download links'
      return 'ok'
    })()""",
    *[f"""(()=>{{
      const b=$('[data-install="{i}"]')
      if(b){{if(message.includes("Unable")||message.includes("Could not"))return message;b.click();return 'wait'}}
      return packs.length==={i+1}?'ok':article.innerText
    }})()""" for i in range(4)],
    """(()=>{
      $('[data-page=Dictionary]').click()
      for(const [w,word] of Object.entries({hice:'hacer',house:'house',Hund:'Hund',kutya:'kutya'})){
        input.value=w
        search()
        if(selected?.word!==word)return w+' → '+selected?.word
      }
      $('#settings').click();$('[data-page=Packs]').click()
      $('[data-remove]').click()
      return 'ok'
    })()""",
    "packs.length===3?'ok':'wait'",
    """(()=>{
      window.testImport='wait'
      const p={version:2,kind:'translations',lang:'hu',target:'en',source:'LexiCache test',
        license:'CC0',url:'https://example.org/',entries:{teszt:['test entry']}}
      const blob=data=>new Blob([JSON.stringify(data)])
      ;(async()=>{
        await install(blob(p),'test.json')
        if(!lookupTerms('hu','teszt').get('en')?.has('test entry'))throw Error('translation import')
        await install(blob({...p,url:'javascript:bad'}),'test.json')
        if(!message.includes('Could not')||!(await store('get','test.json')).entries.teszt)throw Error('invalid replacement')
        const g={...builtin.get('grammar-en'),lessons:[{...builtin.get('grammar-en').lessons[0],title:'<b>test</b>'}]}
        await install(blob(g),'test.json')
        if(!grammarLessons('en').filter(l=>l.level===g.lessons[0].level).map(l=>lessonCard(l)).join('').includes('&lt;b&gt;test'))throw Error('grammar import')
        await store('delete','test.json')
        await refresh()
        window.testImport=additions.length?'removal failed':'ok'
      })().catch(error=>window.testImport=error.message)
      return 'ok'
    })()""",
    "window.testImport",
    """(()=>{
      $('#settings').click()
      const transfer=new DataTransfer()
      transfer.items.add(new File(["source,target\\napple,alma"],"example.csv"))
      const field=$('#import-file')
      field.files=transfer.files
      field.dispatchEvent(new Event('change',{bubbles:true}))
      return 'ok'
    })()""",
    """(()=>{
      if($('#import-options').hidden)return 'picker failed'
      $('#import-lang').value='en'
      $('#import-target').value='hu'
      $('#confirm-import').click()
      return 'ok'
    })()""",
    """(()=>{
      if(!additions.length)return $('#import-result').textContent.startsWith('Could not')?'CSV import failed':'wait'
      if(additions[0].entries.apple[0]!=='alma')return 'CSV pair missing'
      $('[data-extra]').click()
      return 'ok'
    })()""",
    "additions.length?'wait':'ok'",
    """(()=>{
      if(topicPacks.length!==4||!topicsFor('es').Animals?.includes('perro'))return 'topics'
      decks=[];saveDecks()
      $('[data-page=Cards]').click()
      $('#deck-lang').value='es';$('#deck-target').value='en'
      $('#deck-lang').dispatchEvent(new Event('change',{bubbles:true}))
      $('#deck-target').value='en'
      $('#deck-topic').value='Animals'
      $('[data-deck-action=create]').click()
      const deck=decks[0]
      if(!deck||deck.cards.length!==20||deck.target!=='en')return 'topic deck: '+article.innerText.slice(0,200)
      $('[data-deck-action=study]').click()
      if(cardView.ask!=='choose'||document.querySelectorAll('.choices button').length!==4)return 'choose mode'
      const right=[...$('.choices').children].findIndex(b=>b.textContent.slice(1)===cardView.options.find(o=>o===shownAnswer(deck)))
      $('[data-choice="'+right+'"]').click()
      if(cardView.result!==2||!$('.choices .right'))return 'choose result'
      $('[data-grade="2"]').click()
      cardView={mode:'deck',deckId:deck.id};deck.mode='flip';deck.cards.forEach(c=>Object.assign(c,{reps:0,lapses:0,due:0,ivl:0}));deck.newCount=0;saveDecks();render()
      $('[data-deck-action=study]').click()
      if(!$('.card-word'))return 'study view'
      $('[data-deck-action=show]').click()
      return 'ok'
    })()""",
    "/*cards-preview*/'ok'",
    """(()=>{
      const deck=decks[0]
      if(!$('.card-answer'))return 'card back: '+article.innerText.slice(0,200)
      $('[data-grade="2"]').click()
      if(deck.cards.filter(c=>c.reps).length!==1||cardView.queue.length!==19)return 'grading'
      $('[data-grade]')?.click()
      $('[data-deck-action=show]').click();$('[data-grade="0"]').click()
      if(!cardView.queue.length)return 'again requeue'
      $('[data-deck-action=home]').click()
      $('[data-deck-build=random]').click()
      $('[data-deck-action=create]').click()
      if(decks.length!==2||decks[1].cards.length!==20||!decks[1].name.includes('Random'))return 'random deck'
      input.value='casa';$('[data-page=Dictionary]').click();input.value='casa';setPair('es','en')
      const pick=$('#add-deck')
      if(!pick)return 'deck picker'
      pick.value=decks[0].id;pick.dispatchEvent(new Event('change',{bubbles:true}))
      if(!decks[0].cards.some(c=>c.word==='casa'))return 'add from entry'
      JSON.parse(localStorage.lexicacheDecks)
      decks=[];saveDecks()
      return 'ok'
    })()""",
    """(()=>{
      // tests/fixtures/mini.apkg, inlined: the desktop host only serves app files.
      const bytes=Uint8Array.from(atob('UEsDBBQAAAAIAFySlV02x8e1WAIAAABAAAAQAAAAY29sbGVjdGlvbi5hbmtpMu3bTU8TQRgH8FlaIdFgNRx68LBPVg8CTaHdhEB5UdBeFGIElAPhMO0O25XdnWZfEgjpoY1JP44H734PL34I7ybObAJlC8SLCZr8f9luZ56ZZ6Y7l9lt0733214i6FhGAU/IZo+YYbCXRIyxgnoV2cjEWN1gf1Zg1YM30zr54TIr7aoTAAAAAAAA/FcG5YmpcrlsfJ5OeMsXoUxEnJ0Kr3abm/tN2t/c2m5SFqLn9+mS51COFybCFRF1Iy/g0RmdiLOKCi/M0SLNLVxJdNN8aiJOEz0+hanvVy7DKrGWTwzGpryYcSxXJdbzice+E9864yisEu1R4mx/3pgqz8wYg/VsZdrSV8dEblVUYHxNblyG64sQSEf48fVrv37VjmifxDd85Pxlzupnc6O0xdQBAAAAAAAAALfqrxqTbFDoG+dWza6v2HZtaWXZatC55Tnq7WqwQlbIA6GjH2Wbt3RAf8mgAofnl00HMnKsXoVGkR3BQy9088HmKQ+6vrB6R72emjqb8aLttTjmqZ/oBKuea9nrqqHiTqOx44We1evp5//i1DdW+l76WhKqAAAAAP+4L0+GJ5PscfHHvGu/W/310+eRK01fhi6dAgAAwJ1Ru3Tx7fCT3qX7D9y63qXbPObmWmujI9NYrC20NirUkYFYa0Ubh7FMQ6ehe1SDrn1k7nikKyRiStKsWH069O6p0dbdmh7M5Yk02zwxmz7pMjmpiAJRfTbs6F4v3EXdqyuiSJqOdHW3rEI+dyJe1XcRd71EAAAAAAAAAPD3mB/C7A8BkoL0jLLfCqq/AVBLAwQUAAAACABckpVdQ7+mowQAAAACAAAABQAAAG1lZGlhq64FAFBLAQIUAxQAAAAIAFySlV02x8e1WAIAAABAAAAQAAAAAAAAAAAAAACAAQAAAABjb2xsZWN0aW9uLmFua2kyUEsBAhQDFAAAAAgAXJKVXUO/pqMEAAAAAgAAAAUAAAAAAAAAAAAAAIABhgIAAG1lZGlhUEsFBgAAAAACAAIAcQAAAK0CAAAAAA=='),c=>c.charCodeAt(0))
      window.ankiDone='wait'
      $('[data-page=Cards]').click()
      importDeck(new File([bytes],'mini.apkg')).then(()=>{
        const a=cardView.anki
        if(!a||a.front!==0||a.back!==1||a.extra!==2)return window.ankiDone='fields '+JSON.stringify(a&&[a.front,a.back,a.extra])
        if(localStorage.cardLang!=='es')return window.ankiDone='language guess'
        $('[data-deck-action=anki-import]').click()
        const deck=decks[0]
        if(!deck||deck.cards.length!==4||deck.cards[2].back!=='house, home'||deck.cards[0].note!=='El perro ladra.')
          return window.ankiDone='import '+JSON.stringify(deck&&deck.cards.slice(0,3))
        decks=[];saveDecks();cardView={mode:'home'}
        window.ankiDone='ok'
      }).catch(e=>window.ankiDone=e.message)
      return 'ok'
    })()""",
    "window.ankiDone",
    """(()=>{
      window.langDone='wait'
      const p={version:2,kind:'translations',lang:'fi',target:'fr',source:'LexiCache test',license:'CC0',url:null,
        entries:{koira:['chien'],kissa:['chat']}}
      install(new Blob([JSON.stringify(p)]),'fi-fr.json').then(async()=>{
        if(!codes.includes('fi')||!codes.includes('fr'))return window.langDone='codes '+codes
        if(![...language.options].some(o=>o.value==='fi'&&o.textContent==='Finnish'))return window.langDone='menu'
        $('[data-page=Dictionary]').click();input.value='koira';setPair('fi','fr')
        if(selected?.word!=='koira'||!lookupTerms('fi','koira').get('fr')?.has('chien'))return window.langDone='lookup'
        await store('delete','fi-fr.json');await refresh()
        window.langDone=codes.includes('fi')?'not removed':'ok'
      }).catch(e=>window.langDone=e.message)
      return 'ok'
    })()""",
    "window.langDone",
    """(()=>{
      // Translate page without network: engine choice on desktop, online link to Google.
      localStorage.trMode='offline';localStorage.trEngine='opus';localStorage.trFrom='en';localStorage.trTo='hu'
      $('[data-page=Translate]').click()
      if(!DESKTOP||$('#tr-engine')?.value!=='opus'||!$('[data-tr-go]'))return 'translate offline'
      localStorage.trEngine='bergamot';localStorage.trMode='online';render()
      const t=$('#tr-input');t.value='Good morning';t.dispatchEvent(new Event('input',{bubbles:true}))
      const href=$('#tr-google')?.href||''
      $('[data-tr-swap]').click()
      if($('#tr-from').value!=='hu'||$('#tr-to').value!=='en')return 'swap '+$('#tr-from').value+' '+$('#tr-to').value
      if(!$('[data-tr-mic]')||!$('[data-tr-say]'))return 'translate speech buttons'
      $('#settings').click()
      if(!$('#tts-engine')||!$('#stt-model'))return 'speech settings'
      localStorage.trMode='offline';$('[data-page=Dictionary]').click()
      return href.startsWith('https://translate.google.com/?sl=en&tl=hu&text=Good%20morning')?'ok':'google '+href
    })()""",
    """(()=>{
      // The meaning table connects languages by sense: Spanish orilla and Hungarian part share "bank (river)".
      if(!senseRows||senseLangs.size!==3)return 'meaning tables'
      if(!lookupTerms('es','orilla').get('hu')?.has('part'))return 'es-hu by meaning'
      if(lookupTerms('hu','part').get('de')?.has('Bank'))return 'senses leaked'
      input.value='bank';setPair('en','')
      if(!$('#by-meaning'))return 'by meaning section'
      return 'ok'
    })()"""
])
step = next(steps)


def run():
    if "grammarPacks.length" in step and "--translations" in sys.argv:
        from gi.repository import Gdk
        Gdk.pixbuf_get_from_window(window.get_window(), 0, 0, *window.get_size()).savev("translations-preview.png", "png", [], [])
    if "for(const lang of new Set(grammarPacks" in step and "--preview" in sys.argv:
        from gi.repository import Gdk
        Gdk.pixbuf_get_from_window(window.get_window(), 0, 0, *window.get_size()).savev("grammar-preview.png", "png", [], [])
    if "cards-preview" in step and "--cards" in sys.argv:
        from gi.repository import Gdk
        Gdk.pixbuf_get_from_window(window.get_window(), 0, 0, *window.get_size()).savev("cards-preview.png", "png", [], [])
    view.evaluate_javascript(step, -1, None, None, None, checked)


def checked(view, res):
    global step, result
    try:
        msg = view.evaluate_javascript_finish(res).to_string()
        if msg == "ok":
            step = next(steps, None)
        elif msg != "wait":
            print("Failure:", msg)
            Gtk.main_quit()
            return
        if not step:
            print("Linux desktop checks passed")
            result = 0
            Gtk.main_quit()
        else:
            GLib.timeout_add(400, run)
    except GLib.Error as error:
        print(error)
        Gtk.main_quit()


def loaded(view, event):
    if event == WebKit2.LoadEvent.FINISHED:
        GLib.timeout_add(400, run)


view.connect("load-changed", loaded)
GLib.timeout_add_seconds(60, Gtk.main_quit)
Gtk.main()
sys.exit(result)
