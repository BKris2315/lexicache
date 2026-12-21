"""Build LexiCache meaning tables from English Wiktionary translation tables.

English Wiktionary gives each sense of a word a translation table: "bank (financial
institution)" lists Bank, bank, banco…; "bank (edge of a river)" lists Ufer, part, orilla….
Each such sense becomes one row. senses-en.json holds the rows (English word, part of
speech, gloss); senses-<lang>.json maps row numbers to that language's words, with
transliterations such as Japanese romaji where Wiktionary records them. Two languages
connect only through a shared row, so words meet only when they share a meaning.

Input: the English-edition Kaikki extract for English (kaikki.org-dictionary-English.jsonl.gz).
Needs wordfreq==3.1.1 to choose the most common English headwords.
"""
import argparse
import gzip
import json
from collections import defaultdict
from pathlib import Path

LANGS = ["de", "es", "hu", "fr", "it", "pt", "nl", "sv", "fi", "pl", "cs", "ru", "el", "tr", "ja", "zh", "ko", "ar"]
BUILTIN = {"de", "es", "hu"}
SKIP_TAGS = {"archaic", "obsolete", "dated", "rare", "vulgar", "offensive", "derogatory", "slur", "dialectal", "nonstandard"}
SOURCE = "English Wiktionary translation tables via Kaikki"
# Wiktionary files Mandarin under cmn; LexiCache shows it as Chinese.
ALIASES = {"cmn": "zh"}
URL = "https://kaikki.org/dictionary/English/"


def clean(text):
    text = " ".join(str(text or "").split())
    return "" if not text or any(c in text for c in "[]{}<>|=") or len(text) > 60 else text


def collect(lines, words):
    """Return rows [(word, pos, gloss)] and per-language {row: [terms]} and {term: roman}."""
    rows, terms, roman, seen = [], defaultdict(dict), defaultdict(dict), {}
    for line in lines:
        record = json.loads(line)
        word = record.get("word", "")
        if record.get("lang_code") != "en" or word not in words:
            continue
        groups = defaultdict(list)
        for item in record.get("translations") or []:
            groups[clean(item.get("sense"))].append(item)
        for sense in record.get("senses", []):
            gloss = clean((sense.get("glosses") or [""])[-1])
            for item in sense.get("translations") or []:
                groups[clean(item.get("sense")) or gloss].append(item)
        for gloss, items in groups.items():
            by_lang = defaultdict(list)
            for item in items:
                lang, term = item.get("lang_code"), clean(item.get("word"))
                lang = ALIASES.get(lang, lang)
                if lang in LANGS and term and not (set(item.get("tags") or []) & SKIP_TAGS) and term not in by_lang[lang]:
                    by_lang[lang].append(term)
                    if item.get("roman"):
                        roman[lang][term] = clean(item["roman"])
            if len(by_lang) < 2:
                continue
            key = (word, record.get("pos", ""), gloss)
            if key not in seen:
                seen[key] = len(rows)
                rows.append([word, record.get("pos", ""), gloss])
            row = seen[key]
            for lang, found in by_lang.items():
                terms[lang].setdefault(row, [])
                terms[lang][row] += [t for t in found if t not in terms[lang][row]]
    return rows, terms, roman


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("input", type=Path, help="kaikki.org-dictionary-English.jsonl.gz")
    parser.add_argument("--words", type=int, default=20000, help="Most common English headwords to include")
    parser.add_argument("--edition", required=True, help="Edition label shared by all files, e.g. 2026-10-30")
    args = parser.parse_args()
    from wordfreq import top_n_list  # Build-time only.
    words = set([w for w in top_n_list("en", args.words * 2) if w.isalpha()][:args.words])
    with gzip.open(args.input, "rt", encoding="utf8") as lines:
        rows, terms, roman = collect(lines, words)
    meta = dict(version=2, kind="senses", source=SOURCE, url=URL, license="CC BY-SA 4.0", edition=args.edition)
    out = {"en": Path("app/packs/senses-en.json")}
    out.update({lang: Path("app/packs" if lang in BUILTIN else "meanings") / f"senses-{lang}.json" for lang in LANGS})
    Path("meanings").mkdir(exist_ok=True)
    out["en"].write_bytes(encode({**meta, "lang": "en", "rows": rows}))
    print(out["en"], len(rows), "rows", out["en"].stat().st_size, "bytes")
    for lang in LANGS:
        if not terms[lang]:
            continue
        pack = {**meta, "lang": lang, "rows": {str(k): v for k, v in sorted(terms[lang].items())}}
        if roman[lang]:
            pack["roman"] = roman[lang]
        out[lang].write_bytes(encode(pack))
        print(out[lang], len(terms[lang]), "rows", out[lang].stat().st_size, "bytes")
    # The optional languages, for the app's download list.
    listing = [{"lang": lang, "rows": len(terms[lang]), "size": out[lang].stat().st_size}
               for lang in LANGS if lang not in BUILTIN and terms[lang]]
    Path("meanings/index.json").write_text(json.dumps({"edition": args.edition, "files": listing}, indent=1) + "\n")
