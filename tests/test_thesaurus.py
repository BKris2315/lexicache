import json
import unittest
from pathlib import Path

from build_thesaurus import build, collect, relations, sense_indices

PACKS = Path(__file__).resolve().parents[1] / "app/packs"
WORDS = {"en": "happy", "de": "schnell", "es": "rápido", "hu": "gyors"}


class ThesaurusTests(unittest.TestCase):
    def test_english_sense_and_thesaurus_items(self):
        record = {"word": "happy", "pos": "adj", "senses": [
            {"glosses": ["Feeling pleasure."], "synonyms": [{"word": "glad"}, {"word": "happy"}],
             "antonyms": [{"word": "sad"}]},
            {"glosses": ["Lucky."]}],
            "synonyms": [{"word": "fortunate", "_dis1": "0 90"},
                         {"word": "jocund", "tags": ["archaic"]},
                         {"word": "Thesaurus:happy"},
                         {"word": "content", "_dis1": "40 30"}]}
        self.assertEqual(relations(record), {
            "Feeling pleasure.": {"synonyms": ["glad"], "antonyms": ["sad"]},
            "Lucky.": {"synonyms": ["fortunate"], "antonyms": []},
            None: {"synonyms": ["content"], "antonyms": []}})

    def test_native_sense_index(self):
        record = {"word": "schnell", "pos": "adj", "senses": [
            {"glosses": ["mit hoher Geschwindigkeit"], "sense_index": "1"},
            {"glosses": ["in kurzer Zeit"], "sense_index": "2"}],
            "synonyms": [{"word": "rasch", "sense_index": "1, 2"},
                         {"word": "geschwind", "sense_index": "1", "raw_tags": ["veraltend"]}],
            "antonyms": [{"word": "langsam", "sense_index": "1"}]}
        found = relations(record)
        self.assertEqual(found["mit hoher Geschwindigkeit"], {"synonyms": ["rasch"], "antonyms": ["langsam"]})
        self.assertEqual(found["in kurzer Zeit"]["synonyms"], ["rasch"])

    def test_sense_text_and_ranges(self):
        record = {"word": "rápido", "pos": "adj", "senses": [{"glosses": ["Que se mueve muy deprisa."]}],
                  "synonyms": [{"word": "veloz", "sense": "Que se mueve muy deprisa."}]}
        self.assertEqual(list(relations(record)), ["Que se mueve muy deprisa."])
        self.assertEqual(sense_indices("[1–3]"), ["1", "2", "3"])

    def test_merge_and_budget(self):
        records = [{"word": "go", "pos": "verb", "senses": [{"glosses": ["move"], "synonyms": [{"word": "proceed"}]}]},
                   {"word": "go", "pos": "verb", "senses": [{"glosses": ["move"], "synonyms": [{"word": "travel"}]}]},
                   {"word": "skip", "pos": "verb", "senses": [{"glosses": ["x"], "synonyms": [{"word": "y"}]}]}]
        self.assertEqual(collect(records, {"go"}), {"go": [
            {"pos": "verb", "sense": "move", "synonyms": ["proceed", "travel"]}]})
        pack = build(records, "en", ["go", "skip"], limit=80)
        self.assertEqual(list(pack["entries"]), ["go"])
        with self.assertRaises(ValueError):
            build([], "en", ["go"])

    def test_demote_repeat_and_general(self):
        record = {"word": "Haus", "pos": "noun", "senses": [
            {"glosses": ["Gebäude"], "sense_index": "1"}, {"glosses": ["Bauwerk"], "sense_index": "2"}],
            "synonyms": [{"word": "Tempel", "sense_index": "1, 2", "tags": ["colloquial"]},
                         {"word": "Gebäude", "sense_index": "1, 2"}]
                        + [{"word": f"w{i}"} for i in range(30)]}
        groups = collect([record])["Haus"]
        self.assertEqual(groups[0], {"pos": "noun", "sense": "Gebäude", "synonyms": ["Gebäude", "Tempel"]})
        self.assertEqual(len(groups), 2)
        self.assertNotIn("sense", groups[1])
        self.assertEqual(len(groups[1]["synonyms"]), 24)

    def test_shipped_files(self):
        for lang, word in WORDS.items():
            path = PACKS / f"thesaurus-{lang}.json"
            with self.subTest(lang=lang):
                self.assertLessEqual(path.stat().st_size, 10_000_000)
                data = json.loads(path.read_text(encoding="utf8"))
                self.assertEqual((data["kind"], data["lang"], data["license"]), ("thesaurus", lang, "CC BY-SA 4.0"))
                self.assertIn(word, data["entries"])
                for groups in data["entries"].values():
                    for group in groups:
                        self.assertTrue(group.get("synonyms") or group.get("antonyms"))
