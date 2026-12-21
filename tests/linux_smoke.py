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
          const rendered=[...document.querySelectorAll('[data-translation]')]
          if(!rendered.some(b=>b.textContent===expected)||rendered.some(b=>b.dataset.translation!==dst))
            return src+' to '+dst+': '+article.innerText.slice(0,200)
        }
        setPair(src,'')
        for(const [code,words] of lookupTerms(src,word)){
          const rendered=[...document.querySelectorAll('[data-translation='+code+']')].map(b=>b.textContent)
          if(rendered.length!==words.size || !rendered.every(w=>words.has(w)))return 'All '+src+' '+code
        }
      }
      setPair('','')
      if(!['en','es','de'].every(code=>document.querySelector('[data-origin=hu][data-translation='+code+']')))return 'both All'
      $('[data-origin=hu][data-translation=es]').click()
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
      if(grammarPacks.length!==4||!grammarPacks.every(p=>p.lessons.length===6))return 'grammar packs'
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
      for(const lang in library){
        document.querySelector('[data-lang='+lang+']').click()
        for(const lv of levels){
          document.querySelector('[data-level='+lv+']').click()
          if(!library[lang][lv].every(([title])=>guide[title]?.length>160))return lang+lv
          const expected=library[lang][lv].length+grammarPacks.filter(p=>p.lang===lang).flatMap(p=>p.lessons.filter(l=>l.level===lv)).length
          if(document.querySelectorAll('details').length!==expected)return lang+lv+' lesson count' 
        }
      }
      $('[data-page=Packs]').click()
      if(document.querySelectorAll('a[download][href^="packs/"]').length!==22)return 'download links'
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
      $('[data-page=Packs]').click()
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
        if(!externalLessons('en',g.lessons[0].level).includes('&lt;b&gt;test'))throw Error('grammar import')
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
    "additions.length?'wait':'ok'"
])
step = next(steps)


def run():
    if "grammarPacks.length" in step and "--translations" in sys.argv:
        from gi.repository import Gdk
        Gdk.pixbuf_get_from_window(window.get_window(), 0, 0, *window.get_size()).savev("translations-preview.png", "png", [], [])
    if "for(const lang in library)" in step and "--preview" in sys.argv:
        from gi.repository import Gdk
        Gdk.pixbuf_get_from_window(window.get_window(), 0, 0, *window.get_size()).savev("grammar-preview.png", "png", [], [])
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
