"""LexiCache desktop application. All resources are bundled alongside the executable."""
import shutil
import sys
from pathlib import Path

from PySide6.QtCore import QUrl
from PySide6.QtGui import QDesktopServices, QIcon
from PySide6.QtWebEngineCore import QWebEnginePage, QWebEngineProfile
from PySide6.QtWebEngineWidgets import QWebEngineView
from PySide6.QtWidgets import QApplication, QFileDialog, QMessageBox

ROOT = Path(__file__).resolve().parent / "app"


class Page(QWebEnginePage):
    def acceptNavigationRequest(self, url, kind, main):
        if url.scheme() == "https":
            QDesktopServices.openUrl(url)
            return False
        return url == QUrl.fromLocalFile(str(ROOT / "index.html"))


def create_window():
    view = QWebEngineView()
    view.setWindowTitle("LexiCache")
    view.setWindowIcon(QIcon(str(ROOT / "icon-192.png")))
    view.resize(1120, 850)
    page = Page(QWebEngineProfile.defaultProfile(), view)
    view.setPage(page)

    def external(request):
        if request.requestedUrl().scheme() == "https":
            QDesktopServices.openUrl(request.requestedUrl())

    def export(request):
        if request.url().scheme() == "blob":
            target, _ = QFileDialog.getSaveFileName(view, "Save pack", "lexicache.json", "JSON (*.json)")
            if target:
                request.setDownloadDirectory(str(Path(target).parent))
                request.setDownloadFileName(Path(target).name)
                request.accept()
                return
        request.cancel()
        pack = Path(request.url().toLocalFile())
        if pack.parent in (ROOT / "packs", ROOT / "sources") and pack.is_file():
            target, _ = QFileDialog.getSaveFileName(view, "Export pack", pack.name, "All files (*)")
            if target:
                try:
                    shutil.copyfile(pack, target)
                except OSError as error:
                    QMessageBox.warning(view, "Export failed", str(error))

    page.newWindowRequested.connect(external)
    page.profile().downloadRequested.connect(export)
    view.load(QUrl.fromLocalFile(str(ROOT / "index.html")))
    return view


if __name__ == "__main__":
    app = QApplication(sys.argv)
    app.setApplicationName("Folio")  # Keep the existing Qt profile.
    app.setApplicationDisplayName("LexiCache")
    window = create_window()
    window.show()
    sys.exit(app.exec())
