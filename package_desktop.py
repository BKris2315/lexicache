"""Build on each target OS using the environment from requirements-desktop.txt."""
import os
from pathlib import Path
from PyInstaller.__main__ import run

os.chdir(Path(__file__).resolve().parent)
run(["--name", "LexiCache-Qt", "--windowed", "--onedir", "--add-data", "app:app",
     "--add-data", "LICENSE:.", "--add-data", "THIRD_PARTY.md:.",
     "--exclude-module", "PyQt6", "--exclude-module", "PyQt5", "desktop.py"])
