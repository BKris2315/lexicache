import itertools
import json
from pathlib import Path
import tempfile
import unittest

from build_translations import read_tei

ROOT = Path(__file__).resolve().parents[1]
PACKS = ROOT / "app/packs"
WORDS = {"en": "house", "hu": "ház", "de": "Haus", "es": "casa"}


class ResourceTests(unittest.TestCase):
    def test_every_pair(self):
        for src, dst in itertools.permutations(WORDS, 2):
            path = PACKS / f"{src}-{dst}.json"
            with self.subTest(path=path):
                data = json.loads(path.read_text(encoding="utf8"))
                self.assertEqual((data["lang"], data["target"]), (src, dst))
                self.assertIn(WORDS[dst], data["entries"][WORDS[src]])
                self.assertLessEqual(path.stat().st_size, 10_000_000)
                self.assertTrue(all(len(t) == len(set(t)) for t in data["entries"].values()))

    def test_grammar(self):
        for lang in WORDS:
            data = json.loads((PACKS / f"grammar-{lang}.json").read_text(encoding="utf8"))
            self.assertEqual(data["lang"], lang)
            self.assertEqual(len(data["lessons"]), 6)
            for lesson in data["lessons"]:
                self.assertGreater(len(lesson["detail"]), len(lesson["summary"]))
                self.assertIn("Special:PermanentLink/", lesson["url"])

    def test_tei(self):
        xml = """<TEI xmlns="http://www.tei-c.org/ns/1.0"><entry>
          <form><orth> forest </orth></form><sense>
          <cit type="trans"><quote>erdô</quote></cit>
          <cit type="trans"><quote>erdő</quote></cit>
          <cit type="example"><quote>skip</quote></cit>
        </sense></entry></TEI>"""
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "sample.tei"
            path.write_text(xml, encoding="utf8")
            self.assertEqual(list(read_tei(path,"en","hu")["forest"]), ["erdő"])

    def test_manifest_lists_every_resource(self):
        listed = json.loads((PACKS / "index.json").read_text())["resources"]
        catalog = json.loads((ROOT / "app/catalog.js").read_text().split("=", 1)[1])
        skip = {"index.json", "lexicache.schema.json", "spanish.json"} | {Path(c["path"]).name for c in catalog}
        shipped = {path.stem for path in PACKS.glob("*.json") if path.name not in skip}
        self.assertEqual(set(listed), shipped)
        self.assertEqual(len(listed), len(set(listed)))

    def test_converter_included(self):
        self.assertEqual((ROOT/"build_translations.py").read_bytes(),
                         (ROOT/"app/sources/build_translations.py").read_bytes())
