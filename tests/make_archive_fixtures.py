"""Write the small FreeDict-style archives used by tests/formats.mjs. Standard library only.

mini-src.tar.xz holds a TEI dictionary, mini-dictd.tar.xz a dictd .index/.dict.dz pair and
mini-stardict.tar.xz a StarDict dictionary with HTML entries (sametypesequence=h), the
three layouts FreeDict publishes. Run from the repository root.
"""
import gzip
import io
import struct
import tarfile
from pathlib import Path

OUT = Path("tests/fixtures")
B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"


def b64(n):
    out = ""
    while True:
        out = B64[n % 64] + out
        n //= 64
        if not n:
            return out


def archive(name, files):
    with tarfile.open(OUT / name, "w:xz") as tar:
        for path, data in files.items():
            info = tarfile.TarInfo(path)
            info.size = len(data)
            info.mtime = 0
            tar.addfile(info, io.BytesIO(data))
    print(OUT / name, (OUT / name).stat().st_size, "bytes")


tei = """<?xml version="1.0" encoding="UTF-8"?>
<TEI xmlns="http://www.tei-c.org/ns/1.0"><teiHeader><fileDesc><publicationStmt><availability>
<p>Available under the terms of the <ref target="https://www.gnu.org/licenses/gpl-2.0.html">GNU General Public License ver. 2.0 and any later version</ref>.</p>
</availability></publicationStmt></fileDesc></teiHeader><text><body>
<entry><form><orth>koira</orth></form><sense><cit type="trans"><quote>chien</quote></cit></sense></entry>
<entry><form><orth>kissa</orth></form><sense><cit type="trans"><quote>chat</quote></cit></sense></entry>
</body></text></TEI>""".encode()
archive("mini-src.tar.xz", {"fin-fra/fin-fra.tei": tei, "fin-fra/COPYING": b"GPL"})

entries = [("00databaseshort", "Mini dictd"), ("afstel", "afstel /ˈɐfstˌæl/\nfail, neglect, omit"),
           ("bedrog", "bedrog /bədrˈɔx/\n1. swindle\n2. fraud; deceit")]
data, index = b"", []
for word, body in entries:
    raw = body.encode() + b"\n"
    index.append(f"{word}\t{b64(len(data))}\t{b64(len(raw))}")
    data += raw
archive("mini-dictd.tar.xz", {"afr-eng/afr-eng.index": ("\n".join(index) + "\n").encode(),
                              "afr-eng/afr-eng.dict.dz": gzip.compress(data, mtime=0)})

words = [("dog", "<div><ol><li><div>kutya</div></li><li><div>eb</div></li></ol></div>"),
         ("house", "<div><div>ház</div></div>")]
dict_bytes, idx = b"", b""
for word, html in words:
    body = html.encode()
    idx += word.encode() + b"\0" + struct.pack(">II", len(dict_bytes), len(body))
    dict_bytes += body
ifo = (f"StarDict's dict ifo file\nversion=3.0.0\nbookname=Mini\nwordcount={len(words)}\n"
       f"idxfilesize={len(idx)}\nsametypesequence=h\n").encode()
archive("mini-stardict.tar.xz", {"eng-hun/eng-hun.ifo": ifo, "eng-hun/eng-hun.idx.gz": gzip.compress(idx, mtime=0),
                                 "eng-hun/eng-hun.dict.dz": gzip.compress(dict_bytes, mtime=0)})
