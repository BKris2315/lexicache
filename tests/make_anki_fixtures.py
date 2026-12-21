"""Write the two tiny Anki packages used by tests/anki.mjs.

mini.apkg mirrors the classic schema (collection.anki2, models as JSON in col) and holds a
field long enough to need SQLite overflow pages. mini21b.apkg mirrors Anki 2.1.50+
(collection.anki21b, zstd-compressed, notetypes and a WITHOUT ROWID fields table).
Needs the zstandard package. Run from the repository root.
"""
import json
import sqlite3
import tempfile
import zipfile
from pathlib import Path

import zstandard

OUT = Path("tests/fixtures")
NOTES = [("perro", "dog", "El perro ladra."), ("gato", "cat", "El gato duerme."),
         ("casa", "<b>house</b>, home<br>[sound:casa.mp3]", "Mi casa es tu casa."),
         ("largo", "long " + "x" * 6000, "Un texto muy largo.")]


def classic(path):
    db = sqlite3.connect(path)
    db.executescript("""
      CREATE TABLE col (
          id integer primary key, /* 0 */
          models text not null,   /* 1 */
          decks text not null     /* 2 */
      );
      CREATE TABLE notes (
          id              integer primary key,   /* 0 */
          guid            text not null,         /* 1 */
          mid             integer not null,      /* 2 */
          flds            text not null          /* 3 */
      );""")
    models = {"1329331698": {"id": "1329331698", "name": "Vocab", "flds": [{"name": "Word"}, {"name": "Meaning"}, {"name": "Example"}]}}
    decks = {"1": {"name": "Default"}, "2": {"name": "Spanish::Mini"}}
    db.execute("insert into col values (1, ?, ?)", (json.dumps(models), json.dumps(decks)))
    for i, fields in enumerate(NOTES):
        db.execute("insert into notes values (?, ?, ?, ?)", (1000 + i, f"g{i}", 1329331698, "\x1f".join(fields)))
    db.commit()
    db.close()


def modern(path):
    db = sqlite3.connect(path)
    db.executescript("""
      CREATE TABLE notetypes (id integer NOT NULL PRIMARY KEY, name text NOT NULL, config blob NOT NULL);
      CREATE TABLE fields (ntid integer NOT NULL, ord integer NOT NULL, name text NOT NULL, config blob NOT NULL,
                           PRIMARY KEY (ntid, ord)) without rowid;
      CREATE TABLE decks (id integer PRIMARY KEY NOT NULL, name text NOT NULL);
      CREATE TABLE notes (id integer PRIMARY KEY, guid text NOT NULL, mid integer NOT NULL, flds text NOT NULL);""")
    db.execute("insert into notetypes values (1700000000000, 'Basic', x'')")
    for ord_, name in enumerate(["Source Text", "Target Text", "Notes"]):
        db.execute("insert into fields values (1700000000000, ?, ?, x'')", (ord_, name))
    db.execute("insert into decks values (1, 'Default'), (2, ?)", ("German\x1fMini",))
    for i, (word, meaning, example) in enumerate(NOTES):
        db.execute("insert into notes values (?, ?, ?, ?)", (2000 + i, f"h{i}", 1700000000000, "\x1f".join([meaning, word, example])))
    db.commit()
    db.close()


with tempfile.TemporaryDirectory() as tmp:
    for name, builder, member, packed in [("mini.apkg", classic, "collection.anki2", False),
                                          ("mini21b.apkg", modern, "collection.anki21b", True)]:
        db = Path(tmp) / name
        builder(db)
        data = db.read_bytes()
        if packed:
            data = zstandard.ZstdCompressor().compress(data)
        with zipfile.ZipFile(OUT / name, "w", zipfile.ZIP_DEFLATED) as z:
            z.writestr(member, data)
            z.writestr("media", "{}")
        print(OUT / name, (OUT / name).stat().st_size, "bytes")
