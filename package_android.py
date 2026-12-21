"""Build a test APK from the shared app with JDK 11+ and Android SDK 35."""
import os
from pathlib import Path
import subprocess
import tempfile
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
os.chdir(ROOT)
SDK = Path(os.environ.get("ANDROID_HOME", os.environ.get("ANDROID_SDK_ROOT", "Android/Sdk")))
TOOLS = Path(os.environ.get("LEXICACHE_BUILD_TOOLS", SDK / "build-tools/35.0.0"))
JAR = Path(os.environ.get("LEXICACHE_ANDROID_JAR", SDK / "platforms/android-35/android.jar"))
SRC = ROOT / "platforms/android"
OUT = ROOT / "dist/LexiCache-Android.apk"
KEY = ROOT / "build/lexicache-debug.jks"
if not KEY.exists() and (ROOT / "build/folio-debug.jks").exists():
    (ROOT / "build/folio-debug.jks").rename(KEY)


def tool(name):
    if os.name == "nt":
        name += ".bat" if name in ("d8", "apksigner") else ".exe"
    return TOOLS / name


def run(*args):
    subprocess.run(list(map(str, args)), check=True)


def build(tmp):
    classes = tmp / "classes"
    classes.mkdir()
    run("javac", "-encoding", "UTF-8", "--release", "8", "-classpath", JAR,
        "-d", classes, *SRC.rglob("*.java"))
    run(tool("d8"), "--min-api", 26, "--lib", JAR, "--output", tmp, *classes.rglob("*.class"))
    run(tool("aapt2"), "compile", "--dir", SRC/"res", "-o", tmp/"res.zip")
    run(tool("aapt2"), "link", "-I", JAR, "--manifest", SRC/"AndroidManifest.xml",
        "-A", ROOT/"app", "-o", tmp/"base.apk", tmp/"res.zip")
    with ZipFile(tmp/"base.apk", "a") as apk:
        apk.write(tmp/"classes.dex", "classes.dex")
        apk.write(ROOT/"LICENSE", "assets/LICENSE")
        apk.write(ROOT/"THIRD_PARTY.md", "assets/THIRD_PARTY.md")
    run(tool("zipalign"), "-f", "4", tmp/"base.apk", tmp/"aligned.apk")
    if not KEY.exists():
        run("keytool", "-genkeypair", "-keystore", KEY, "-storepass", "android",
            "-keypass", "android", "-alias", "androiddebugkey", "-keyalg", "RSA",
            "-validity", "10000", "-dname", "CN=Android Debug,O=Android,C=US")
    run(tool("apksigner"), "sign", "--ks", KEY, "--ks-pass", "pass:android",
        "--out", OUT, tmp/"aligned.apk")
    run(tool("apksigner"), "verify", "--verbose", OUT)
    print(OUT)


if __name__ == "__main__":
    KEY.parent.mkdir(exist_ok=True)
    OUT.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        build(Path(temp))
