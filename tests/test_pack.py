import json
import unittest
from pathlib import Path

from build_pack import build


class PackTests(unittest.TestCase):
    def test_filter_and_deduplicate(self):
        form = {"form": "went", "tags": ["past"]}
        record = {"lang_code": "en", "pos": "verb", "word": "go",
                  "senses": [{"glosses": ["move"]}],
                  "forms": [form, form, {"form": "metadata", "tags": ["table-tags"]}]}
        lines = map(json.dumps, [dict(record, lang_code="es"), dict(record, word="run"),
                                 record, record])
        pack = build(lines, "en", 1, {"go"})
        self.assertEqual(len(pack["entries"]), 1)
        self.assertEqual(pack["entries"][0]["forms"], {"past": ["went"]})

    def test_no_entries(self):
        with self.assertRaises(ValueError):
            build([], "es", 10)

    def test_bundled_pack(self):
        path = Path(__file__).resolve().parents[1] / "app/packs/spanish.json"
        pack = json.loads(path.read_text(encoding="utf8"))
        self.assertEqual(pack["license"], "CC BY-SA 4.0")
        self.assertEqual(len(pack["entries"]), 64)
        self.assertTrue(any("hice" in forms for entry in pack["entries"]
                            if entry["word"] == "hacer" for forms in entry["forms"].values()))

    def test_dictionary_catalog(self):
        app = Path(__file__).resolve().parents[1] / "app"
        catalog = json.loads((app / "catalog.js").read_text().split("=", 1)[1])
        self.assertEqual({row["lang"] for row in catalog}, {"en", "es", "de", "hu"})
        for row in catalog:
            data = (app / row["path"]).read_bytes()
            self.assertEqual(len(data), row["size"])
            self.assertLessEqual(len(data), 10_000_000)
            pack = json.loads(data)
            self.assertEqual(pack["lang"], row["lang"])
            self.assertEqual(pack["license"], "CC BY-SA 4.0")
            self.assertEqual(len(pack["entries"]), row["count"])
            self.assertEqual(len({entry["word"] for entry in pack["entries"]}), row["words"])
