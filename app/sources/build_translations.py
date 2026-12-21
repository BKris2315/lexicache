"""Convert downloaded FreeDict, WikDict and Kaikki files. See PACKS.md."""
import argparse
import gzip
import json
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


def convert(path):
    if path.suffix==".tei":
        src,dst = [ISO[c] for c in path.stem.split("-")]
        table = read_tei(path,src,dst)
        if "hu" in [src,dst]:
            ver = "0.4.1" if src=="hu" else "0.2.1"
            url = f"https://download.freedict.org/dictionaries/{path.stem}/{ver}/freedict-{path.stem}-{ver}.src.tar.xz"
            write(src,dst,table,"FreeDict "+ver,url,"GPL-2.0-only" if src=="hu" else "GPL-2.0-or-later")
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
