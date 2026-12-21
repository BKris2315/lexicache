"""Build the bundled dictionaries from English-edition Kaikki JSONL samples."""
import json
from pathlib import Path
import sys
from wordfreq import zipf_frequency
from build_pack import LANGUAGES, convert


def select_records(path, lang):
    records = {}
    with path.open(encoding="utf8") as lines:
        for line in lines:
            raw = json.loads(line)
            word = raw["word"]
            if raw["lang_code"] != lang or not word.isalpha() or raw["pos"] not in {
                "verb", "noun", "adj", "adv", "pron", "prep", "conj", "det", "article", "intj", "num"
            }:
                continue
            entry = convert(raw)
            if not entry:
                continue
            key = word, entry["pos"]
            if key in records:
                old = records[key]
                old["senses"] = list(dict.fromkeys(old["senses"] + entry["senses"]))[:12]
                for label, words in entry["forms"].items():
                    old["forms"][label] = list(dict.fromkeys(old["forms"].get(label, []) + words))
            else:
                records[key] = entry
    ranked = sorted(records.values(), key=lambda e: -zipf_frequency(e["word"], lang))
    selected = []
    remaining = 9900000
    for entry in ranked:
        size = len(encode(entry)) + 1
        if size <= remaining:
            selected.append(entry)
            remaining -= size
        if len(selected) == 5000:
            break
    return sorted(selected, key=lambda e: e["word"].casefold())


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode()


if __name__ == "__main__":
    catalog = []
    for lang, name in LANGUAGES.items():
        entries = select_records(Path(sys.argv[1]) / f"lexicache-{name}.jsonl", lang)
        data = encode(dict(version=1, lang=lang, entries=entries,
                           source="English Wiktionary via Kaikki", license="CC BY-SA 4.0"))
        path = f"packs/{lang}.json"
        (Path("app") / path).write_bytes(data)
        words = {e["word"] for e in entries}
        catalog.append(dict(lang=lang, name=name + " dictionary", path=path,
                            count=len(entries), words=len(words), size=len(data)))
        print(catalog[-1], words.intersection("house love dog cat go run water ser estar hacer ir casa amor Hund Haus sein gehen haben és van ház kutya".split()),flush=True)
    Path("app/catalog.js").write_text("const catalog = " + json.dumps(catalog, indent=2) + "\n")
