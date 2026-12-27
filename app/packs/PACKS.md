# LexiCache pack integration guide

## Getting data into LexiCache

Choose **Settings → Import a file**. Browse on your device, select a member for ZIP archives, choose source and target languages for tabular and XML files, and press **Install selected file**. Use **Settings → Download from FreeDict** for one-click downloads. Use **Packs** for bundled dictionaries and the installed definition list. Saved imports can be exported as LexiCache JSON. Android opens its system document picker. Windows and Linux show a save dialog.

### Accepted formats

| File | Interpretation | Required input |
|---|---|---|
| .json | LexiCache v1 definitions or v2 translations, thesaurus, topics and grammar | One object matching the schema below |
| .csv, .tsv | Bilingual word lists | Headword followed by one or more translations in separate columns |
| .tei, .xml | FreeDict or WikDict TEI P5 | Headword in entry/form/orth and translations in cit type="trans" / quote |
| .tmx, .xml | Translation Memory eXchange | tu containing tuv elements with xml:lang or lang and a seg |
| .jsonl | English-edition Kaikki extract | Select the language of the headwords |
| .gz | One gzip-compressed input above | Retain the inner filename extension, e.g. words.tsv.gz |
| .zip | Container of supported files | Select one file at a time. Nested ZIPs are unsupported |
| .tar, .tar.xz, .tar.gz | Container of supported files, as FreeDict publishes them (.src, .dictd and .stardict downloads) | Select one file at a time |
| StarDict in an archive | Plain-text or HTML bilingual dictionary | Matching basename for .ifo, .idx or .idx.gz and .dict or .dict.dz |
| dictd in an archive | Bilingual dictd dictionary | Matching basename for .index and .dict or .dict.dz |

Use UTF-8. Input size is capped at 32,000,000 bytes, and tar archives at 160,000,000 bytes unpacked. A ZIP can have up to 128 members, with 32 MB per recognized file and 80 MB total recognized decompressed data. The converted JSON pack must fit 10,000,000 bytes. Split larger data before importing. A JSON pack is limited to 10 MB even inside an archive. Archive members are processed in memory. Executables and unknown member types are ignored. Anki packages are imported under Cards. Arbitrary SQLite databases and JSON, PDF, DSL, Aard 2 .slob files and general-purpose XML are unsupported. HTML StarDict and dictd entries are split into terms: the headword line and pronunciation are dropped, and numbered or comma-separated senses become separate translations.

### Downloading from free sources

**Settings → FreeDict dictionaries** lists all of FreeDict's roughly 350 dictionaries from its published catalog. Choose **Install** to download the TEI source archive from freedict.org, unpack it and install it; the license is read from the dictionary's header. Languages without built-in data are added to the menus. The browser version can only reach FreeDict's own dictionaries through its GitHub mirror; the WikDict-based pairs need the desktop or Android app, or a manual download.

**Packs → Get more from free sources** links to download pages for dictionaries, thesauri, grammar and Anki decks, with direct installs for the AnkiLangs and Tatoeba decks. The desktop and Android apps download on the page's behalf from a fixed list of hosts: freedict.org, download.freedict.org, raw.githubusercontent.com, github.com and its release servers, download.wikdict.com and kaikki.org.

**Tabular data.** Use commas in CSV or tabs in TSV. The optional first row may begin with word, source or term and then translation or target. Quote fields containing separators or line breaks with double quotes. Escape a literal double quote by doubling it. Empty rows are ignored. Repeated headwords merge and duplicate translations are removed. A third column is another translation, so remove unrelated columns such as frequency counts.

```csv
word,translation
dog,kutya
dog,eb
"hello, friend","szia, barátom"
```

**TEI and TMX.** LexiCache reads plain text, normalizes whitespace, and ignores markup. External DTDs are never fetched. Internal DTD subsets are rejected. TEI must already be in the chosen direction. TMX uses two-letter tags, so en-US is treated as en. All matching source and target segments within one unit are paired. Segment alignment does not create definitions. Very long text nodes and deeply nested XML are unsupported.

**StarDict.** Choose the .ifo entry inside the ZIP. Use a matching 32-bit big-endian index and sametypesequence=m. Word count, index size and article bounds are checked. Each article becomes a single translation string. Synonyms in .syn files, binary media, embedded markup and 64-bit offsets are unsupported.

**Provenance.** Supply the actual source, license and HTTPS link when known. A local translation import may use a null URL, a filename as its source and an unspecified license. This grants no redistribution rights. Keep the original file and its notices. The importer normalizes Unicode and repairs legacy Hungarian ô and û spellings. Downloaded FreeDict sources are tied to [a pinned revision](https://github.com/freedict/fd-dictionaries/tree/5bdceeac8d0dba3298c1bebe734f60d54dad30f7). The additional [Spanish–English dictionary](https://raw.githubusercontent.com/freedict/fd-dictionaries/5bdceeac8d0dba3298c1bebe734f60d54dad30f7/spa-eng/spa-eng.tei) is GPL-2.0-or-later. The catalog retains its original source link.

### Common JSON requirements

- Use ISO 639 language codes in lowercase, such as `hu`, `en`, `es`, `de`, `fi` or `fr`. A script or region subtag may follow, as in `pt-BR` or `sr-Latn`. Any language works: installing a Finnish–French file adds Finnish and French to the From and To menus, and removing it takes them away again. Language names come from the system, so `fi` appears as Finnish. Grammar, thesaurus and topic files for a new language plug in the same way.
- Use numeric versions, double-quoted keys and JSON arrays. Use standard JSON without comments or trailing commas. The other file types above are converted before storage.
- Write human-readable text as plain Unicode. Normalize to NFC and preserve accents and capitalization. LexiCache renders imported text literally. Supply ordinary absolute HTTPS links for attribution, including a slash after the hostname.
- Importing a file again with the same filename replaces its previous import, including when its kind changes. A different filename adds a separate pack. Validation runs before replacement. Remove translations and grammar in Settings and definitions in Packs. ZIP members use their path inside the archive as the filename. This leaves the original source file alone.
- Imports use IndexedDB in the current app profile. Each platform and browser has an independent profile. Keep copies of your files. Clearing the profile or browser site data removes user imports.
- The four optional version 1 dictionaries are installed separately. Version 2 translation and grammar resources shipped with LexiCache load automatically. Download them from Packs for inspection or reuse. Importing the same shipped file again is unnecessary.
- The [JSON Schema](lexicache.schema.json) describes the three formats. File size, unique JSON keys, provenance, source rights and educational correctness require separate checks. Unknown properties are reserved and should be omitted.

## Dictionary selection

**From** restricts the source language. **To** restricts the target. For example, From Hungarian and To German searches the Hungarian-to-German index. The arrow swaps the selectors. Selecting the same language on both sides shows local definitions and forms for that language. Definitions in the bundled version 1 data are written in English.

**From All** searches every source language. **To All** lists all available target languages and distinct translations for the selected spelling. When From is All, matching spellings in additional source languages appear under separate headings. The suggestion list is capped at 100. There is no 100-term cap on the selected word's translations. A missing pair can mean the source lacks that word or spelling. Searches also consider inflected forms from installed definition packs.

Spelling and prefix lookup ignore case and combining marks, with exact spelling preferred. Data joins use the original headword. Translations are grouped by headword across parts of speech and senses. They are alternatives, not guarantees of interchangeability in a sentence. Reverse indexes invert attested pairs. Every installed or imported dictionary also works the other way round: an English→Japanese file answers Japanese→English lookups, labelled "reversed". Japanese words written in kana show Hepburn romaji and can be found by typing it; words with kanji need a reading, which these dictionaries do not include. No machine translation or automatic chaining through a third language is performed.

## Version 1 · English Wiktionary definitions and inflections

```json
{
  "version": 1,
  "lang": "es",
  "source": "English Wiktionary via Kaikki",
  "license": "CC BY-SA 4.0",
  "entries": [
    {
      "word": "andar",
      "pos": "verb",
      "senses": ["to walk"],
      "forms": {
        "first-person preterite singular": ["anduve"],
        "past participle": ["andado"]
      }
    }
  ]
}
```

All shown fields are required. The source and license strings are fixed because the app links these entries to English Wiktionary. Use this format only for that source. Each of the 1–5,000 entries has a nonempty headword, a part-of-speech string, one or more definition strings and a forms object. Use `verb` to enable the Conjugation label. Other values such as `noun` and `adj` use Forms. Keys of forms are grammatical labels, each value is an array of spelling strings. Use `{}` when no forms are available. A headword may occur in multiple entries with different parts of speech.

### Convert an English-edition Kaikki extract

Download a per-language JSONL or JSONL.gz file from [Kaikki](https://kaikki.org/dictionary/). Run from the repository root with Python 3.10 or later.

```sh
python3 build_pack.py kaikki.org-dictionary-Spanish.jsonl.gz my-spanish.json --lang es --limit 1000
python3 build_pack.py kaikki.org-dictionary-Spanish.jsonl.gz selected.json --lang es --words spanish.txt
```

Input records need word, lang_code, pos and senses. Each usable sense supplies a glosses array. Form-only senses are skipped. The last gloss of each sense is kept, up to 12 distinct glosses. Optional forms contain form and tags. Identical label–spelling pairs and table metadata are dropped. The word list uses whitespace separators and exact spelling. Reduce the limit if the output exceeds 10 MB. The separate build_catalog.py script selects the shipped frequency-ranked samples.

## Version 2 · Directional translation dictionary

```json
{
  "version": 2,
  "kind": "translations",
  "lang": "hu",
  "target": "de",
  "source": "Example lexicon contributors",
  "url": "https://example.org/lexicon/",
  "license": "CC BY-SA 4.0",
  "entries": {
    "ház": ["Haus"],
    "kutya": ["Hund", "Rüde"]
  }
}
```

All fields are required. The two codes must differ. Supply source attribution and license as nonempty strings. Use an HTTPS source URL or null for a private local file. Use one direction per file. The entries object holds 1–200,000 distinct nonblank headword keys, each mapped to a nonempty array of nonblank translated terms. Phrases are allowed on either side. Avoid embedded NUL characters. Never repeat an object key to express multiple translations. JSON parsers can silently keep only the last occurrence.

LexiCache combines the lists from matching active dictionaries and removes identical target strings. Multiple imported packs can contribute to one pair. Reversing the selectors uses a separately supplied reverse dictionary. If distributing a reverse index, identify it in source and verify the resulting readings. Language codes are not inferred from filenames.

### Recreate the bundled bilingual resources

The repository includes build_translations.py, a standard-library converter for these specific archives. It derives language and attribution from the documented filenames. Do not assign those names to unrelated files. The converter reads TEI P5 entries from form/orth and sense descendants with cit type="trans" and quote. It merges duplicate entries, normalizes whitespace and Unicode, repairs older Hungarian ô and û spellings, and omits pronunciations, examples, sense boundaries and part-of-speech tags.

1. Download the six WikDict TEI files in the source list below. Keep names such as eng-deu.tei. Use the recommended edition for spa-eng and the no-infl edition for the other five.
2. Extract eng-hun/eng-hun.tei and hun-eng/hun-eng.tei from the two included FreeDict archives. Keep the TEI filenames.
3. Save the German and Spanish raw Kaikki extracts as de.gz and es.gz. These are native-edition extracts, distinct from the version 1 inputs. The converter reads translations with lang_code hu on German or Spanish records, then builds a direct index and a reverse index.
4. Run the following in a working copy. Outputs replace the corresponding generated files in app/packs. Review the counts and file sizes after an upstream update. Split oversized user dictionaries by headword before importing.

```sh
python3 build_translations.py data/eng-deu.tei data/deu-eng.tei data/spa-eng.tei data/eng-spa.tei data/spa-deu.tei data/deu-spa.tei
python3 build_translations.py data/eng-hun.tei data/hun-eng.tei data/de.gz data/es.gz
python3 -m unittest discover -s tests
```

## Version 2 · Grammar

```json
{
  "version": 2,
  "kind": "grammar",
  "title": "Example grammar",
  "lang": "en",
  "source": "Example grammar contributors",
  "license": "CC BY-SA 4.0",
  "lessons": [
    {
      "level": "A1",
      "title": "Short answers",
      "summary": "Repeat the auxiliary in a short answer.",
      "example": "Can you swim? Yes, I can.",
      "translation": "",
      "detail": "Find the helper in the question. Here it is can. Change you to I and keep can. The answer can omit swim because the listener already knows the activity.",
      "url": "https://example.org/grammar/answers"
    }
  ]
}
```

All shown fields are required except title, a short name for the Source menu; without it the source text is shown. Use 1–1,000 lessons per file. Each lesson needs a level from A1, A2, B1, B2, C1 and C2, a title, a compact summary, an example, a translation string, a detailed explanation and an HTTPS citation. The translation string can be empty, for example for English. Other strings must be nonblank. Put the rule and core exception in the summary. Use detail for a worked explanation suitable for a first encounter. Cite a stable revision where possible.

A longer topic can use `sections` instead of `example`, `translation` and `detail`:

```json
{
  "version": 2,
  "kind": "grammar",
  "title": "Example reference grammar",
  "lang": "de",
  "source": "Example grammar contributors",
  "license": "CC BY-SA 4.0",
  "lessons": [
    {
      "category": "Pronouns",
      "level": "A1",
      "title": "Personal pronouns in the Akkusativ",
      "summary": "The direct object takes the Akkusativ form: mich, dich, ihn, sie, es, uns, euch, sie, Sie.",
      "url": "https://example.org/grammar/pronouns",
      "sections": [
        {
          "heading": "The forms",
          "table": {"head": ["", "Nominativ", "Akkusativ"], "rows": [["I", "ich", "mich"], ["you", "du", "dich"]]}
        },
        {
          "heading": "Watch out",
          "text": "Only some pronouns change:\n• er becomes **ihn**\n• sie and es stay the same",
          "examples": [["Er sieht **mich**.", "He sees me."]]
        }
      ]
    }
  ]
}
```

Each section has a heading and at least one of `text`, `table` and `examples`. In text, a line break starts a new paragraph, lines that begin with "• " form a list, and **double asterisks** mark bold, which also works in table cells and examples. A table has a `head` row and `rows` with the same number of cells, plus an optional `caption`. Examples are pairs of a sentence and its translation. An optional `category`, such as "Verbs and tenses", groups topics on the Grammar page. Set `"original": true` when the topic was written for the pack rather than adapted; `url` is then optional and, if given, points to related reading. A pack titled "LexiCache guide" is listed first in the Source menu.

Lessons appear in Grammar under their language, as titles that open when tapped. **All** lists every level, grouped by category, or by source for lessons without one; a level button shows only that level. Choose **Source** to read one pack, the built-in guide or all of them together; each level shows how many lessons the chosen source has. An imported file becomes a new source for its language. Search looks through every part of a lesson, including tables. Multiple files can add lessons to a level. Repeated titles are not used to overwrite built-in content. Level assignments are editorial suggestions.

## Version 2 · Thesaurus

```json
{
  "version": 2,
  "kind": "thesaurus",
  "lang": "en",
  "source": "Example thesaurus contributors",
  "url": "https://example.org/thesaurus",
  "license": "CC BY-SA 4.0",
  "entries": {
    "happy": [
      {"pos": "adj", "sense": "Feeling pleasure or contentment.", "synonyms": ["glad", "cheerful", "content"], "antonyms": ["sad", "unhappy"]},
      {"pos": "adj", "synonyms": ["fortunate", "lucky"]}
    ]
  }
}
```

The entries object maps 1–200,000 headwords to a nonempty list of sense groups. Each group needs a nonblank part of speech and at least one of synonyms or antonyms, each a nonempty list of nonblank terms. The optional sense is the gloss the group belongs to. Leave it out when the source does not say which sense a term belongs to. Use an HTTPS source URL or null.

Groups appear under **Synonyms and antonyms** on the Meanings tab, after the definitions. Only groups with the entry's part of speech are shown, unless none match. Choose a term to look it up in the same language. The four shipped thesaurus files load automatically. They are built with build_thesaurus.py from Wiktionary synonym and antonym sections. Terms labelled obsolete, archaic, rare, dated, offensive or similar are left out.

## Version 2 · Topics

```json
{
  "version": 2,
  "kind": "topics",
  "lang": "es",
  "source": "Example topic lists",
  "url": null,
  "license": "CC BY-SA 4.0",
  "entries": {
    "Kitchen": ["cuchara", "tenedor", "plato", "olla"],
    "Garden": ["flor", "árbol", "césped"]
  }
}
```

The entries object maps 1–500 topic names to lists of 1–5,000 headwords, most useful first. Topics appear under **Cards → By topic** for the file's language. Files for the same language merge, so an imported file can add topics or extend a shipped one. The four shipped files are built with build_topics.py from English Wiktionary topical categories.

## Word cards

**Cards** builds decks by topic, at random, from saved words, or empty for adding words by hand. Add a single word from any dictionary entry with **+ Card**. Each card shows the word and, on the back, its translations into the chosen answer language, the first definition from an installed definition pack and a few synonyms. Choose **Definitions only** to study without translations. Reverse a deck to see the answer first.

Each deck has a study mode. **Mixed**, the default, asks new words as multiple choice and words you have seen twice as typing. **Choose** always offers four answers taken from the deck. **Type** asks you to type the answer: case, accents, punctuation and a leading article (the, der, el, a, az…) are ignored, and about one slip per eight letters counts as nearly right. **Flip** shows the answer for you to grade yourself, as Anki does by default. Choose and Type suggest a grade, Good when right, Hard when nearly right and Again when wrong, and you can pick another one before moving on.

Study grades are Again, Hard, Good and Easy. The schedule follows SM-2: a card you know comes back after 1, 3, then roughly 2.5 times as many days; a missed card returns within the session. Each deck introduces 20 new cards a day unless you change **New cards per day** on the deck page; 0 pauses new cards. **Repeat missed cards** decides whether a card graded Again comes back in the same session. **Cards per session** (20 by default) caps how many cards one **Study** session takes. **Draw** picks that many random cards from the whole deck at any time, as practice that does not change when cards are due; set the number to the deck size to go through everything. The end of a session offers to study more or draw again. Decks and progress are stored on the device in localStorage and are not part of pack exports.

**Import cards** opens Anki packages (.apkg and .colpkg) directly, including the compressed format of Anki 2.1.50 and later. LexiCache reads the note text only: pictures, audio and Anki's own scheduling are left out, and the cards start as new. After choosing the file, pick the fields for the front, the back and an optional extra line such as an example sentence. The fields are guessed from their names and the studied language from the deck name. Repeated words are merged into one card.

It also reads a CSV or TSV file with the word in the first column and the answer in the next. Lines starting with # are skipped, so Anki's plain-text exports work. **Export for Anki** saves a tab-separated file with the word and answer. In Anki choose **File → Import** and keep the tab separator.

## Version 2 · Meaning table

The meaning table links languages by sense. senses-en.json lists one row per meaning of an English word; each senses-<lang>.json gives that language's words for the rows it covers:

```json
{"version": 2, "kind": "senses", "lang": "en", "edition": "2026-10-30", "source": "Example", "url": null, "license": "CC BY-SA 4.0",
 "rows": [["bank", "noun", "institution"], ["bank", "noun", "edge of river or lake"]]}
```

```json
{"version": 2, "kind": "senses", "lang": "hu", "edition": "2026-10-30", "source": "Example", "url": null, "license": "CC BY-SA 4.0",
 "rows": {"0": ["bank"], "1": ["part"]}, "roman": {}}
```

Row numbers refer to senses-en.json of the same edition; files of another edition are ignored. The optional roman object gives transliterations, such as Japanese romaji, which are shown next to the words and can be typed to search. Words that share a row translate each other in any pair of languages, so Spanish orilla and Hungarian part meet through "bank (edge of river or lake)" without ever meeting the financial "bank". Results appear under **By meaning** on the Meanings tab and merge into translations and search. The shipped tables cover German, Spanish and Hungarian for the 20,000 most common English words; **Packs → Get more from free sources → Meaning table languages** adds 15 more. build_senses.py builds them from English Wiktionary translation tables via Kaikki.

## Downloadable LexiCache files

Paths here are relative to the app/packs directory. The in-app download buttons work without a public hosting service in the desktop app.

| Source | English | German | Hungarian | Spanish |
|---|---|---|---|---|
| English | [Definitions](en.json) | [EN → DE](en-de.json) | [EN → HU](en-hu.json) | [EN → ES](en-es.json) |
| German | [DE → EN](de-en.json) | [Definitions](de.json) | [DE → HU](de-hu.json) | [DE → ES](de-es.json) |
| Hungarian | [HU → EN](hu-en.json) | [HU → DE](hu-de.json) | [Definitions](hu.json) | [HU → ES](hu-es.json) |
| Spanish | [ES → EN](es-en.json) | [ES → DE](es-de.json) | [ES → HU](es-hu.json) | [Definitions](es.json) |

Grammar supplements are available in [English](grammar-en.json), [German](grammar-de.json), [Hungarian](grammar-hu.json) and [Spanish](grammar-es.json).

Thesaurus files are available in [English](thesaurus-en.json), [German](thesaurus-de.json), [Hungarian](thesaurus-hu.json) and [Spanish](thesaurus-es.json).

Topic files for word cards are available in [English](topics-en.json), [German](topics-de.json), [Hungarian](topics-hu.json) and [Spanish](topics-es.json).

## Upstream sources and notices

Each resource keeps its own license. LexiCache's code license covers the application code. Preserve source, change and licensing notices with redistributed data.

- **WikDict** by Karl Bartel, based on Wiktionary contributors through DBnary. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Reformatted TEI and deduplicated spellings. Download [EN → DE](https://download.wikdict.com/dictionaries/tei/no-infl/eng-deu.tei), [DE → EN](https://download.wikdict.com/dictionaries/tei/no-infl/deu-eng.tei), [EN → ES](https://download.wikdict.com/dictionaries/tei/no-infl/eng-spa.tei), [ES → EN](https://download.wikdict.com/dictionaries/tei/recommended/spa-eng.tei), [DE → ES](https://download.wikdict.com/dictionaries/tei/no-infl/deu-spa.tei) and [ES → DE](https://download.wikdict.com/dictionaries/tei/no-infl/spa-deu.tei).
- **Wiktionary contributors via Kaikki and Wiktextract**. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Extracted Hungarian translations and inverted both lists. Download [Spanish](https://kaikki.org/dictionary/downloads/es/es-extract.jsonl.gz) or [German](https://kaikki.org/dictionary/downloads/de/de-extract.jsonl.gz) source data. Source histories are available on the corresponding language editions of Wiktionary.
- **Wiktionary thesaurus data via Kaikki and Wiktextract**. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Selected synonym and antonym sections, grouped by sense, filtered and reformatted by build_thesaurus.py. English and Hungarian come from the [English edition](https://en.wiktionary.org/) through the [English](https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl.gz) and [Hungarian](https://kaikki.org/dictionary/Hungarian/kaikki.org-dictionary-Hungarian.jsonl.gz) extracts. German and Spanish come from the [German](https://kaikki.org/dictionary/downloads/de/de-extract.jsonl.gz) and [Spanish](https://kaikki.org/dictionary/downloads/es/es-extract.jsonl.gz) native editions. Source histories are available on the corresponding Wiktionary pages.
- **Open textbook grammar packs**. Grimm Grammar (CC BY 4.0), Willkommen: Deutsch für alle (CC BY-NC-SA 4.0), Trayectos (CC BY-SA 4.0, partly CC BY-NC-SA 4.0), Spanish Grammar in Context (CC BY-NC-SA 4.0), Explorations 1 (CC BY-NC-SA 4.0), ESL Grammar: The Way You Like It (CC BY-NC 4.0), Advanced Academic Grammar for ESL Students (CC BY 4.0) and Ginever's Hungarian Grammar (public domain in the USA). Lessons were condensed, rewritten and corrected. Each lesson links to its source page; the pack records the license. NonCommercial material may not be used commercially. See the [source register](../../docs/SOURCES.md#open-textbook-lessons).
- **FreeDict**. Copyright 1999 Vony Attila and Bui Pol, 2000–2017 FreeDict Project. See the included change logs for individual contributors. [English–Hungarian 0.2.1](https://download.freedict.org/dictionaries/eng-hun/0.2.1/freedict-eng-hun-0.2.1.src.tar.xz) is GPL-2.0-or-later. [Hungarian–English 0.4.1](https://download.freedict.org/dictionaries/hun-eng/0.4.1/freedict-hun-eng-0.4.1.src.tar.xz) is GPL-2.0-only. Converted for LexiCache on 2026-12-21 as described above. Provided without warranty. The package includes the [license](../sources/GPL-2.txt), [English source archive](../sources/eng-hun.tar.xz), [Hungarian source archive](../sources/hun-eng.tar.xz) and [conversion script](../sources/build_translations.py). Keep the corresponding sources and notices with these dictionaries.
- **Wikibooks contributors**. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Selected chapters from [English Grammar](https://en.wikibooks.org/wiki/English_Grammar), [German Grammar](https://en.wikibooks.org/wiki/German/Grammar), [Hungarian](https://en.wikibooks.org/wiki/Hungarian) and [Spanish](https://en.wikibooks.org/wiki/Spanish/Contents) were condensed, reorganized and supplemented with new examples. Each lesson links to its source revision and contributor history.
