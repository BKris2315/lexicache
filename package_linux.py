"""Build a Linux app directory and a Debian package without bundling Chromium."""
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
DIST.mkdir(exist_ok=True)
target = DIST / "LexiCache"
target.mkdir(exist_ok=True)
shutil.copy2(ROOT / "linux.py", target / "LexiCache")
shutil.copy2(ROOT / "LICENSE", target)
shutil.copy2(ROOT / "README.md", target)
shutil.copy2(ROOT / "THIRD_PARTY.md", target)
shutil.copytree(ROOT / "app", target / "app", dirs_exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    shutil.copytree(target, root / "usr/lib/lexicache")
    (root / "usr/bin").mkdir()
    (root / "usr/bin/lexicache").symlink_to("../lib/lexicache/LexiCache")
    (root / "DEBIAN").mkdir()
    (root / "DEBIAN/control").write_text("""Package: lexicache
Version: 0.6.5
Architecture: all
Maintainer: LexiCache contributors <lexicache@example.invalid>
Depends: python3, python3-gi, gir1.2-gtk-3.0, gir1.2-webkit2-4.1 (>= 2.40) | gir1.2-webkit2-4.0 (>= 2.40)
Recommends: speech-dispatcher
Description: LexiCache offline dictionary and pocket grammar
""")
    apps = root / "usr/share/applications"
    apps.mkdir(parents=True)
    (apps / "lexicache.desktop").write_text("""[Desktop Entry]
Type=Application
Name=LexiCache
Exec=/usr/bin/lexicache
Icon=/usr/lib/lexicache/app/icon-192.png
Categories=Education;Dictionary;
Terminal=false
""")
    subprocess.run(["dpkg-deb", "-z3", "--root-owner-group", "--build", tmp,
                    DIST / "lexicache-linux.deb"], check=True)
