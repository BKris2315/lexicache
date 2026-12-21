"""Run from the project directory with python -m tests.desktop_smoke."""
import sys
import tempfile
import os

from PySide6.QtWidgets import QApplication
from PySide6.QtCore import QTimer
from desktop import create_window

profile = tempfile.TemporaryDirectory()
os.environ["XDG_DATA_HOME"] = os.environ["XDG_CACHE_HOME"] = profile.name
app = QApplication([])
app.setApplicationName("LexiCacheTest")
view = create_window()
view.show()
steps = iter([
    """(()=>{
      for(const lang of Object.keys(languages)){
        $('[data-page=Grammar]').click()
        document.querySelector('[data-lang='+lang+']').click()
        for(const level of levels){
          document.querySelector('[data-level='+level+']').click()
          if(document.querySelectorAll('details').length<2 || !article.innerText.includes(languages[lang]))return false
        }
      }
      $('[data-page=Dictionary]').click()
      input.value='anduve'
      search()
      $('[data-tab=Grammar]').click()
      $('.library-link').click()
      if(!article.innerText.includes('Spanish grammar'))return false
      $('#settings').click();$('[data-page=Packs]').click()
      $('[data-install]').click()
      return true
    })()""",
    """(()=>{ $('[data-page=Dictionary]').click()
      input.value='hice'
      search()
      return selected?.word==='hacer' && packs.length===1
    })()"""
])


def check(success):
    if not success:
        print("Desktop check failed", success)
        app.exit(1)
        return
    step = next(steps, None)
    if step:
        QTimer.singleShot(800, lambda: view.page().runJavaScript(step, check))
    else:
        print("Desktop checks passed")
        app.exit(0)


view.loadFinished.connect(check)
QTimer.singleShot(12000, lambda: app.exit(2))
sys.exit(app.exec())
