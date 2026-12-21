"""Publish the x64 Windows host and make an unpack-and-run ZIP."""
from pathlib import Path
import shutil
import subprocess
import tempfile
import os

root = Path(__file__).resolve().parent
out = root / "dist"
out.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    folder = Path(tmp)/"LexiCache"
    args = ["dotnet", "publish", "platforms/windows/LexiCache.csproj", "-c", "Release", "-o", folder]
    if os.environ.get("LEXICACHE_NUGET_SOURCE"):
        args += ["--source", os.environ["LEXICACHE_NUGET_SOURCE"]]
    subprocess.run(args, cwd=root, check=True)
    for name in ["LexiCache.exe", "WebView2-LICENSE.txt", "WebView2-NOTICE.txt",
                 "runtimes/win-x64/native/WebView2Loader.dll", "app/index.html"]:
        if not (folder/name).is_file():
            raise FileNotFoundError(name)
    shutil.make_archive(str(out/"LexiCache-Windows-x64"), "zip", tmp, "LexiCache")
