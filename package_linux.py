"""Build a Linux app directory and a Debian package without bundling Chromium."""
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
DIST.mkdir(exist_ok=True)
target = DIST / "Folio"
target.mkdir(exist_ok=True)
shutil.copy2(ROOT / "linux.py", target / "Folio")
shutil.copy2(ROOT / "LICENSE", target)
shutil.copy2(ROOT / "README.md", target)
shutil.copy2(ROOT / "THIRD_PARTY.md", target)
shutil.copytree(ROOT / "app", target / "app", dirs_exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    shutil.copytree(target, root / "usr/lib/folio")
    (root / "usr/bin").mkdir()
    (root / "usr/bin/folio").symlink_to("../lib/folio/Folio")
    (root / "DEBIAN").mkdir()
    (root / "DEBIAN/control").write_text("""Package: folio-dictionary
Version: 0.4.0
Architecture: all
Maintainer: Folio contributors <folio@example.invalid>
Depends: python3, python3-gi, gir1.2-gtk-3.0, gir1.2-webkit2-4.1 (>= 2.40) | gir1.2-webkit2-4.0 (>= 2.40)
Description: Offline dictionary and pocket grammar
""")
    apps = root / "usr/share/applications"
    apps.mkdir(parents=True)
    (apps / "folio.desktop").write_text("""[Desktop Entry]
Type=Application
Name=Folio
Exec=/usr/bin/folio
Icon=/usr/lib/folio/app/icon-192.png
Categories=Education;Dictionary;
Terminal=false
""")
    subprocess.run(["dpkg-deb", "-z3", "--root-owner-group", "--build", tmp,
                    DIST / "folio-linux.deb"], check=True)
