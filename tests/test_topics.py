import json
import unittest
from pathlib import Path

from build_topics import build, collect

PACKS = Path(__file__).resolve().parents[1] / "app/packs"
SAMPLES = {"en": ("Family", "mother"), "de": ("Animals", "Hund"), "es": ("Animals", "perro"), "hu": ("Food", "kenyér")}


class TopicTests(unittest.TestCase):
    def record(self, word, cats, sense_cats=None, senses=1, **extra):
        return json.dumps(dict(word=word, lang_code="es", pos="noun", categories=cats,
                               senses=[{"glosses": ["x"], "categories": sense_cats or []}] * senses, **extra))

    def test_main_sense_and_first_entry(self):
        lines = [
            self.record("perro", ["Dogs"]),
            self.record("perro", ["Foods"]),                       # later homograph: ignored
            self.record("banco", ["Furniture", "Fish"], ["Furniture"]),  # first sense wins
            self.record("salto", ["Animals"], ["Animals"], senses=4),    # category on every sense
            self.record("-ito", ["Animals"]),
            self.record("culo", ["Anatomy"], senses=1),
        ]
        found = collect(lines, "es")
        self.assertEqual(found["Animals"], {"perro"})
        self.assertEqual(found["Home"], {"banco"})
        self.assertEqual(found["Food"], set())

    def test_rank_filter_and_minimum(self):
        found = {"Animals": {f"w{i}" for i in range(10)} | {"perro", "gato salvaje"}, "Food": {"pan"}}
        pack = build(found, "es", {"perro", "gato salvaje"} | {f"w{i}" for i in range(9)},
                     lambda w: 9 if w == "perro" else 1)
        self.assertEqual(pack["entries"]["Animals"][0], "perro")
        self.assertEqual(pack["entries"]["Animals"][-1], "gato salvaje")
        self.assertNotIn("w9", pack["entries"]["Animals"])
        self.assertNotIn("Food", pack["entries"])

    def test_shipped_files(self):
        for lang, (topic, word) in SAMPLES.items():
            with self.subTest(lang=lang):
                data = json.loads((PACKS / f"topics-{lang}.json").read_text(encoding="utf8"))
                self.assertEqual((data["kind"], data["lang"], data["license"]), ("topics", lang, "CC BY-SA 4.0"))
                self.assertIn(word, data["entries"][topic])
                self.assertGreaterEqual(len(data["entries"]), 20)
