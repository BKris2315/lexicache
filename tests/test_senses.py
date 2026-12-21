import json
import unittest
from pathlib import Path

from build_senses import collect

PACKS = Path(__file__).resolve().parents[1] / "app/packs"


def record(word, pos, translations=(), senses=()):
    return json.dumps(dict(word=word, lang_code="en", pos=pos, translations=list(translations), senses=list(senses)))


class SenseTests(unittest.TestCase):
    def test_one_row_per_sense(self):
        lines = [record("bank", "noun", [
            {"sense": "institution", "lang_code": "de", "word": "Bank"},
            {"sense": "institution", "lang_code": "hu", "word": "bank"},
            {"sense": "edge of river or lake", "lang_code": "de", "word": "Ufer"},
            {"sense": "edge of river or lake", "lang_code": "hu", "word": "part"},
            {"sense": "edge of river or lake", "lang_code": "es", "word": "orilla", "tags": ["archaic"]},
            {"sense": "only one language", "lang_code": "de", "word": "Allein"},
            {"sense": "institution", "lang_code": "ja", "word": "銀行", "roman": "ginkō"},
            {"sense": "institution", "lang_code": "cmn", "word": "银行"}]),
            record("ignored", "noun", [{"sense": "x", "lang_code": "de", "word": "y"}, {"sense": "x", "lang_code": "hu", "word": "z"}])]
        rows, terms, roman = collect(lines, {"bank"})
        self.assertEqual(rows, [["bank", "noun", "institution"], ["bank", "noun", "edge of river or lake"]])
        self.assertEqual(terms["de"], {0: ["Bank"], 1: ["Ufer"]})
        self.assertEqual(terms["hu"][1], ["part"])
        self.assertNotIn(1, terms["es"])
        self.assertEqual(terms["zh"][0], ["银行"])
        self.assertEqual(roman["ja"]["銀行"], "ginkō")

    def test_shipped_tables_share_an_edition(self):
        en = json.loads((PACKS / "senses-en.json").read_text(encoding="utf8"))
        for lang in ("de", "es", "hu"):
            pack = json.loads((PACKS / f"senses-{lang}.json").read_text(encoding="utf8"))
            self.assertEqual(pack["edition"], en["edition"])
            self.assertTrue(all(int(k) < len(en["rows"]) for k in pack["rows"]))
        bank = [i for i, r in enumerate(en["rows"]) if r[0] == "bank" and "river" in r[2]]
        hu = json.loads((PACKS / "senses-hu.json").read_text(encoding="utf8"))["rows"]
        self.assertTrue(any("part" in hu.get(str(i), []) for i in bank))
