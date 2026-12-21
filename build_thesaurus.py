"""Build LexiCache thesaurus resources from Wiktionary synonym and antonym data.

Input is one or more Kaikki JSONL extracts (plain or .gz). English uses the
English Wiktionary edition. German and Spanish use their native editions, whose
synonym sections are larger and labelled in the headword's own language.
Hungarian has no native Kaikki extract, so it uses the English edition.

Each headword maps to sense groups. A group keeps the part of speech, the gloss
of the sense it belongs to when Wiktionary says which one, and the synonyms and
antonyms for it.
"""
import argparse
import gzip
import json
import re
from pathlib import Path

LANGUAGES = {"es": "Spanish", "en": "English", "de": "German", "hu": "Hungarian"}
SOURCES = {
    "en": ("English Wiktionary via Kaikki", "https://kaikki.org/dictionary/English/"),
    "hu": ("English Wiktionary via Kaikki", "https://kaikki.org/dictionary/Hungarian/"),
    "de": ("German Wiktionary via Kaikki", "https://kaikki.org/dictionary/rawdata.html"),
    "es": ("Spanish Wiktionary via Kaikki", "https://kaikki.org/dictionary/rawdata.html"),
}
# Labels that make a term a poor substitute in ordinary modern usage.
EXCLUDED_TAGS = {"obsolete", "archaic", "rare", "misspelling", "nonstandard", "proscribed",
                 "offensive", "derogatory", "pejorative", "slur", "ethnic", "vulgar",
                 "historical", "dated", "uncommon", "eye-dialect", "pronunciation-spelling",
                 "abbreviation", "initialism", "acronym", "clipping", "alt-of"}
# Native editions mark labels in free text.
EXCLUDED_NOTES = re.compile(r"veraltet|veraltend|selten|abwertend|vulgär|derb|obsoleto|"
                            r"desusado|anticuado|poco usado|despectivo|vulgar|malsonante", re.I)
# Informal or regional terms stay, but after the neutral ones.
DEMOTED_TAGS = {"colloquial", "informal", "slang", "regional", "dialectal", "humorous", "jocular",
                "euphemistic", "childish", "Internet"}
MAX_SYNONYMS, MAX_ANTONYMS, MAX_GROUPS, MAX_GENERAL = 12, 8, 12, 24
PARTS_OF_SPEECH = {"noun", "verb", "adj", "adv", "pron", "prep", "conj", "det", "intj", "num",
                   "phrase", "prep_phrase", "particle", "article"}


def clean_term(item, headword):
    word = " ".join(str(item.get("word", "")).split())
    if not word or word.casefold() == headword.casefold():
        return None
    if word.startswith(("Thesaurus:", "Wikisaurus:", "Verzeichnis:", "Anexo:", "See ")):
        return None
    if len(word) > 40 or len(word.split()) > 4 or any(c in word for c in "[]{}<>|=;"):
        return None
    tags = set(item.get("tags") or []) | set(item.get("raw_tags") or [])
    if tags & EXCLUDED_TAGS:
        return None
    note = " ".join(str(item.get(k, "")) for k in ("raw_tags", "qualifier", "note", "topics"))
    if EXCLUDED_NOTES.search(note):
        return None
    return word, bool(tags & DEMOTED_TAGS)


def sense_indices(value):
    """Expand '1, 2', '1–3' or '[1a]' into individual sense numbers."""
    found = []
    for part in re.split(r"[,;]\s*", str(value).strip("[] ")):
        span = re.fullmatch(r"(\d+)\s*[-–]\s*(\d+)", part)
        if span:
            first, last = int(span[1]), int(span[2])
            if 0 < last - first < 20:
                found.extend(str(n) for n in range(first, last + 1))
        elif part:
            found.append(part.strip())
    return found


# Leftovers of wiki markup: citation-needed notes and subscript sense numbers.
GLOSS_NOISE = re.compile(r"\s*\^\(\[[^\]]*\]\)|[\u2080-\u2089]+")


def gloss_of(sense):
    glosses = sense.get("glosses") or sense.get("raw_glosses")
    if not glosses:
        return None
    return " ".join(GLOSS_NOISE.sub("", glosses[-1]).split()) or None


def disambiguated(item, glosses):
    """English Thesaurus items carry per-sense scores in _dis1. Use only a clear winner."""
    try:
        scores = [int(x) for x in str(item.get("_dis1", "")).split()]
    except ValueError:
        return None
    if len(scores) != len(glosses) or not scores:
        return None
    ranked = sorted(scores, reverse=True)
    best = ranked[0]
    if best >= 50 and (len(ranked) == 1 or best >= 2 * max(ranked[1], 1)):
        return glosses[scores.index(best)]
    return None


def relations(record):
    """Return {gloss or None: {"synonyms": [...], "antonyms": [...]}} in sense order."""
    headword = record["word"]
    senses = [s for s in record.get("senses", []) if not s.get("form_of") and gloss_of(s)]
    glosses = [gloss_of(s) for s in senses]
    by_index = {str(s["sense_index"]): gloss_of(s) for s in senses if s.get("sense_index")}
    groups = {}

    def add(gloss, kind, item):
        term = clean_term(item, headword)
        if term:
            bucket = groups.setdefault(gloss, {"synonyms": {}, "antonyms": {}})[kind]
            word, demoted = term
            bucket[word] = bucket.get(word, demoted) and demoted

    for sense, gloss in zip(senses, glosses):
        for kind in ("synonyms", "antonyms"):
            for item in sense.get(kind) or []:
                add(gloss, kind, item)
    for kind in ("synonyms", "antonyms"):
        for item in record.get(kind) or []:
            targets = []
            if item.get("sense_index"):
                targets = [by_index[i] for i in sense_indices(item["sense_index"]) if i in by_index]
            if not targets and item.get("sense"):
                label = " ".join(GLOSS_NOISE.sub("", str(item["sense"])).split())
                match = next((g for g in glosses if g == label or g.startswith(label)), None)
                targets = [match or label]
            if not targets:
                targets = [disambiguated(item, glosses)]
            for gloss in dict.fromkeys(targets):
                add(gloss, kind, item)
    order = {g: i for i, g in enumerate(glosses)}
    ranked = sorted(groups.items(), key=lambda kv: (kv[0] is None, order.get(kv[0], len(order))))
    # sorted() is stable, so neutral terms keep their source order ahead of demoted ones.
    flat = lambda terms: sorted(terms, key=terms.get)
    return {g: {k: flat(v[k]) for k in v} for g, v in ranked if v["synonyms"] or v["antonyms"]}


def read_records(paths, lang):
    for path in paths:
        opener = gzip.open if path.suffix == ".gz" else open
        with opener(path, "rt", encoding="utf8") as lines:
            for line in lines:
                try:
                    record = json.loads(line)
                except json.JSONDecodeError:
                    break  # A truncated final line in a partial download.
                if record.get("lang_code") == lang and record.get("pos") in PARTS_OF_SPEECH:
                    yield record


def collect(records, wanted=None):
    """Merge records into headword -> list of groups."""
    entries = {}
    for record in records:
        word = record["word"]
        if wanted is not None and word not in wanted:
            continue
        found = relations(record)
        if not found:
            continue
        groups = entries.setdefault(word, [])
        for gloss, terms in found.items():
            same = next((g for g in groups if g["pos"] == record["pos"] and g.get("sense") == gloss), None)
            if same is None:
                same = {"pos": record["pos"]}
                if gloss:
                    same["sense"] = gloss
                groups.append(same)
            for kind in ("synonyms", "antonyms"):
                merged = list(dict.fromkeys(same.get(kind, []) + terms[kind]))
                if merged:
                    same[kind] = merged
    for word, groups in entries.items():
        kept, seen = [], set()
        for group in groups:
            general = "sense" not in group
            for kind, cap in (("synonyms", MAX_GENERAL if general else MAX_SYNONYMS), ("antonyms", MAX_ANTONYMS)):
                if kind in group:
                    group[kind] = group[kind][:cap]
            # Wiktionary often repeats one list under neighbouring senses. Show it once.
            key = group["pos"], tuple(group.get("synonyms", ())), tuple(group.get("antonyms", ()))
            if key not in seen:
                seen.add(key)
                kept.append(group)
        senses = [g for g in kept if "sense" in g][:MAX_GROUPS]
        entries[word] = senses + [g for g in kept if "sense" not in g]
    return entries


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode()


def build(records, lang, priority, limit=5_000_000):
    """Keep headwords in priority order until the size budget is spent."""
    entries = collect(records, set(priority))
    selected, remaining = {}, limit
    for word in priority:
        if word in entries and word not in selected:
            size = len(encode({word: entries[word]})) + 1
            if size <= remaining:
                selected[word] = entries[word]
                remaining -= size
    if not selected:
        raise ValueError("No synonyms or antonyms found")
    source, url = SOURCES[lang]
    return dict(version=2, kind="thesaurus", lang=lang, source=source, url=url,
                license="CC BY-SA 4.0", entries=dict(sorted(selected.items(), key=lambda kv: kv[0].casefold())))


def headword_priority(packs, lang):
    """Definition-pack headwords first, then translation headwords by how many pairs list them."""
    order = []
    definitions = packs / f"{lang}.json"
    if definitions.exists():
        order += [e["word"] for e in json.loads(definitions.read_text(encoding="utf8"))["entries"]]
    counts = {}
    for other in LANGUAGES:
        path = packs / f"{lang}-{other}.json"
        if other != lang and path.exists():
            for word in json.loads(path.read_text(encoding="utf8"))["entries"]:
                counts[word] = counts.get(word, 0) + 1
    order += sorted(counts, key=lambda w: (-counts[w], len(w), w))
    return list(dict.fromkeys(order))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("inputs", type=Path, nargs="+", help="Kaikki JSONL or JSONL.gz extracts")
    parser.add_argument("--lang", choices=LANGUAGES, required=True)
    parser.add_argument("--packs", type=Path, default=Path("app/packs"),
                        help="Folder with the definition and translation packs that choose headwords")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--limit", type=int, default=5_000_000, help="Size budget in bytes, at most 10 MB")
    args = parser.parse_args()
    if not 1 <= args.limit <= 9_900_000:
        parser.error("Choose a --limit of at most 9,900,000 bytes")
    output = args.output or args.packs / f"thesaurus-{args.lang}.json"
    pack = build(read_records(args.inputs, args.lang), args.lang, headword_priority(args.packs, args.lang), args.limit)
    data = encode(pack)
    output.write_bytes(data)
    groups = sum(len(g) for g in pack["entries"].values())
    print(f"{output}: {len(pack['entries'])} headwords, {groups} groups, {len(data)} bytes")
