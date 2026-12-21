"""Bundle importable resources with the format guide and upstream sources."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
(root / "dist").mkdir(exist_ok=True)
with ZipFile(root / "dist/lexicache-packs.zip", "w", ZIP_DEFLATED) as archive:
    archive.write(root / "LICENSE", "LICENSE")
    for folder in ("packs", "sources"):
        for path in sorted((root / "app" / folder).iterdir()):
            if path.is_file() and path.name != "spanish.json":
                archive.write(path, f"{folder}/{path.name}")
