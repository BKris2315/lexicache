"""Convert downloaded FreeDict, WikDict and Kaikki files. See PACKS.md."""
import argparse
import gzip
import json
import re
from pathlib import Path
import xml.etree.ElementTree as ET
from collections import defaultdict
import unicodedata

ISO = {"eng":"en", "deu":"de", "spa":"es", "hun":"hu"}
OUT = Path("app/packs")
CC = "CC BY-SA 4.0"


def clean(text, lang):
    text = " ".join(text.split())
    if lang == "hu":
        text = text.translate(str.maketrans("ôûÔÛ", "őűŐŰ"))
    return unicodedata.normalize("NFC", text)


def read_tei(path, src, dst):
    table = defaultdict(dict)
    for _, node in ET.iterparse(path):
        if node.tag.rsplit("}", 1)[-1] != "entry":
            continue
        words = [clean("".join(e.itertext()),src) for e in node.findall("./{*}form/{*}orth")]
        translations = [clean("".join(q.itertext()),dst) for q in
                        node.findall(".//{*}cit[@type='trans']/{*}quote")]
        for word in words:
            if word and any(translations):
                table[word].update(dict.fromkeys(t for t in translations if t))
        node.clear()
    return table


def english_key(term):
    """The headword an English translation stands for: "to write, wrote, written" is "write"."""
    term = " ".join(term.split())
    parts = re.match(r"^to ([a-z][a-z' -]*?)(?:, [a-z']+){1,2}$", term)
    if parts:
        return parts.group(1)
    if term.startswith("to ") and len(term.split()) <= 3:
        return term[3:]
    return term


def merge_reverse(table, other, key=lambda t: t, words=2):
    """Add the short pairs of the opposite direction, e.g. hu→en "ír: to write" as en→hu "write: ír".

    FreeDict's two Hungarian files cover different words: eng-hun has no entry for "write",
    while hun-eng lists it under "ír". Phrases on either side are left out.
    """
    added = 0
    for word, terms in other.items():
        if len(word.split()) > words:
            continue
        for term in terms:
            head = key(term)
            if head and len(head.split()) <= words and word not in table[head]:
                table[head][word] = None
                added += 1
    return added


def read_kaikki(path, lang):
    direct, reverse = defaultdict(dict), defaultdict(dict)
    with gzip.open(path,"rb") as stream:
        for line in stream:
            if b'"translations"' not in line or b'"hu"' not in line:
                continue
            obj = json.loads(line)
            if obj.get("lang_code") != lang:
                continue
            word = clean(obj["word"], lang)
            for item in obj.get("translations", []):
                if item.get("lang_code") != "hu":
                    continue
                target = clean(item.get("word",""),"hu")
                if word and target and target not in ["-", "?", "—"]:
                    direct[word][target] = None
                    reverse[target][word] = None
    return direct, reverse


def write(src, dst, table, source, url, license=CC):
    assert table
    data = dict(version=2,kind="translations",lang=src,target=dst,
                source=source,url=url,license=license,
                entries={w:list(table[w]) for w in sorted(table)})
    path = OUT / f"{src}-{dst}.json"
    path.write_text(json.dumps(data, ensure_ascii=False,separators=(",",":")),encoding="utf8")
    print(path, len(table), sum(map(len,table.values())), path.stat().st_size, flush=True)


FREEDICT_HU = {}


def write_freedict_hungarian():
    """Write eng-hun and hun-eng, each extended with the other read backwards.

    The merged files contain GPL-2.0-only material from hun-eng, so both carry that licence
    (eng-hun's GPL-2.0-or-later permits it).
    """
    en_hu, hu_en = FREEDICT_HU["en"], FREEDICT_HU["hu"]
    forward = {k: dict(v) for k, v in en_hu.items()}
    backward = {k: dict(v) for k, v in hu_en.items()}
    en_hu, hu_en = defaultdict(dict, forward), defaultdict(dict, backward)
    print("en-hu +", merge_reverse(en_hu, backward, english_key), "pairs from hun-eng")
    print("hu-en +", merge_reverse(hu_en, {english_key(k): v for k, v in forward.items()}), "pairs from eng-hun")
    base = "https://download.freedict.org/dictionaries/"
    write("en", "hu", en_hu, "FreeDict 0.2.1 + hun-eng 0.4.1 reversed",
          base + "eng-hun/0.2.1/freedict-eng-hun-0.2.1.src.tar.xz", "GPL-2.0-only")
    write("hu", "en", hu_en, "FreeDict 0.4.1 + eng-hun 0.2.1 reversed",
          base + "hun-eng/0.4.1/freedict-hun-eng-0.4.1.src.tar.xz", "GPL-2.0-only")


def convert(path):
    if path.suffix==".tei":
        src,dst = [ISO[c] for c in path.stem.split("-")]
        table = read_tei(path,src,dst)
        if "hu" in [src,dst]:
            FREEDICT_HU[src] = table
            if len(FREEDICT_HU) == 2:
                write_freedict_hungarian()
            return
        else:
            folder="recommended" if path.stem=="spa-eng" else "no-infl"
            url=f"https://download.wikdict.com/dictionaries/tei/{folder}/{path.name}"
            write(src,dst,table,"WikDict · Wiktionary via DBnary",url)
    else:
        lang=path.stem
        assert lang in ("de","es")
        url=f"https://kaikki.org/dictionary/downloads/{lang}/{lang}-extract.jsonl.gz"
        a,b = read_kaikki(path,lang)
        source = f"{lang}.wiktionary.org via Kaikki"
        write(lang,"hu",a,source,url)
        write("hu",lang,b,source+" · reverse index",url)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("paths",type=Path,nargs="+")
    for path in parser.parse_args().paths:
        convert(path)
