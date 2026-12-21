"""Turn English Wiktionary extracts from Kaikki into small LexiCache packs."""
import argparse
import gzip
import json
from pathlib import Path

LANGUAGES = {"es": "Spanish", "en": "English", "de": "German", "hu": "Hungarian"}
SKIP = {"table-tags", "inflection-template", "class", "romanization", "canonical"}


def convert(record):
    senses = []
    for sense in record.get("senses", []):
        if sense.get("form_of") or not sense.get("glosses"):
            continue
        gloss = sense["glosses"][-1]
        if gloss not in senses:
            senses.append(gloss)
    if not senses:
        return None
    forms = {}
    seen = set()
    for item in record.get("forms", []):
        tags = item.get("tags", [])
        word = item["form"]
        if not tags or SKIP.intersection(tags) or word in ("-", "—", "–", "?"):
            continue
        label = " ".join(tags)
        if (word, label) not in seen:
            forms.setdefault(label, []).append(word)
            seen.add((word, label))
    return dict(word=record["word"], pos=record["pos"], senses=senses[:12], forms=forms)


def build(lines, lang, limit, words=None):
    entries = []
    for line in lines:
        record = json.loads(line)
        if record.get("lang_code") != lang or (words and record["word"] not in words):
            continue
        entry = convert(record)
        if entry:
            entries.append(entry)
        if len(entries) >= limit:
            break
    if not entries:
        raise ValueError("No matching entries")
    return dict(version=1, lang=lang, entries=entries, source="English Wiktionary via Kaikki",
                license="CC BY-SA 4.0")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--lang", choices=LANGUAGES, required=True)
    parser.add_argument("--limit", type=int, default=1000)
    parser.add_argument("--words", type=Path, help="Whitespace-separated headwords")
    args = parser.parse_args()
    if not 1 <= args.limit <= 5000 or args.input.resolve() == args.output.resolve():
        parser.error("Choose a distinct output and a limit of 1–5000")
    opener = gzip.open if args.input.suffix == ".gz" else open
    words = set(args.words.read_text(encoding="utf8").split()) if args.words else None
    with opener(args.input, "rt", encoding="utf8") as lines:
        pack = build(lines, args.lang, args.limit, words)
    data = json.dumps(pack, ensure_ascii=False, separators=(",", ":")).encode()
    if len(data) > 10_000_000:
        parser.error("Pack exceeds 10 MB. Reduce --limit.")
    args.output.write_bytes(data)
    print(f"{len(pack['entries'])} entries, {len(data)} bytes")
