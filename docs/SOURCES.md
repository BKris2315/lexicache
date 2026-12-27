# Where LexiCache gets its dictionaries and grammar

This register covers the files shipped in LexiCache and the optional downloads listed in Settings. It distinguishes the website that publishes a dataset from the people who wrote the entries. Personal imports can have other sources.

## Definitions, inflections and conjugations

The four optional definition packs under **Packs** come from [English Wiktionary](https://en.wiktionary.org/) through [Kaikki](https://kaikki.org/dictionary/). Kaikki publishes machine-readable extracts made using [Wiktextract](https://github.com/tatuylonen/wiktextract). All four use English descriptions, including entries for non-English words. The source edition is English in each case.

| Headword language | Kaikki download page | LexiCache file |
|---|---|---|
| English | [English](https://kaikki.org/dictionary/English/) | [en.json](../app/packs/en.json) |
| German | [German](https://kaikki.org/dictionary/German/) | [de.json](../app/packs/de.json) |
| Hungarian | [Hungarian](https://kaikki.org/dictionary/Hungarian/) | [hu.json](../app/packs/hu.json) |
| Spanish | [Spanish](https://kaikki.org/dictionary/Spanish/) | [es.json](../app/packs/es.json) |

These are selected extracts under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [wordfreq](https://github.com/rspeer/wordfreq) helps select common headwords during the build. It supplies frequency estimates, not the definitions. LexiCache also includes [original starter entries and conjugation examples](../app/starter.js). The small [spanish.json](../app/packs/spanish.json) file is a legacy Kaikki test fixture.

## Built-in translations

All 12 directions load automatically. The arrows below specify which terms are searchable as headwords.

| Direction | Site and source files | License |
|---|---|---|
| English ↔ German | [WikDict](https://www.wikdict.com/page/download) · [EN → DE](https://download.wikdict.com/dictionaries/tei/no-infl/eng-deu.tei) · [DE → EN](https://download.wikdict.com/dictionaries/tei/no-infl/deu-eng.tei) | CC BY-SA 4.0 |
| English ↔ Spanish | [WikDict](https://www.wikdict.com/page/download) · [EN → ES](https://download.wikdict.com/dictionaries/tei/no-infl/eng-spa.tei) · [ES → EN](https://download.wikdict.com/dictionaries/tei/recommended/spa-eng.tei) | CC BY-SA 4.0 |
| German ↔ Spanish | [WikDict](https://www.wikdict.com/page/download) · [DE → ES](https://download.wikdict.com/dictionaries/tei/no-infl/deu-spa.tei) · [ES → DE](https://download.wikdict.com/dictionaries/tei/no-infl/spa-deu.tei) | CC BY-SA 4.0 |
| English → Hungarian | [FreeDict](https://freedict.org/) · [eng-hun 0.2.1](https://download.freedict.org/dictionaries/eng-hun/0.2.1/freedict-eng-hun-0.2.1.src.tar.xz) plus hun-eng read backwards | GPL-2.0-only |
| Hungarian → English | [FreeDict](https://freedict.org/) · [hun-eng 0.4.1](https://download.freedict.org/dictionaries/hun-eng/0.4.1/freedict-hun-eng-0.4.1.src.tar.xz) plus eng-hun read backwards | GPL-2.0-only |
| German ↔ Hungarian | [German Wiktionary](https://de.wiktionary.org/) · [Kaikki German edition](https://kaikki.org/dictionary/downloads/de/de-extract.jsonl.gz) | CC BY-SA 4.0 |
| Spanish ↔ Hungarian | [Spanish Wiktionary](https://es.wiktionary.org/) · [Kaikki Spanish edition](https://kaikki.org/dictionary/downloads/es/es-extract.jsonl.gz) | CC BY-SA 4.0 |

The two FreeDict Hungarian files cover different words: eng-hun has no entry for "write", while hun-eng lists it under "ír" as "to write, wrote, written". [build_translations.py](../build_translations.py) therefore adds each file's short pairs (up to two words a side) to the other direction, reducing "to write, wrote, written" to "write". This adds about 42,500 pairs each way; no original entry is removed. Because hun-eng is GPL-2.0-only, both merged files carry that licence, which eng-hun's GPL-2.0-or-later permits.

WikDict publishes translations derived from [Wiktionary](https://www.wiktionary.org/) through [DBnary](https://kaiko.getalp.org/about-dbnary/). LexiCache converts the XML files into headword lists. For German and Spanish translations into Hungarian, LexiCache reads the Hungarian equivalents in the two [native-edition Kaikki extracts](https://kaikki.org/dictionary/rawdata.html). Hungarian → German and Hungarian → Spanish are reverse indexes built from those same pairs. They have no separate Hungarian-language source.

### Optional online catalog

**Settings → Download from FreeDict** uses the [FreeDict project on GitHub](https://github.com/freedict/fd-dictionaries/tree/5bdceeac8d0dba3298c1bebe734f60d54dad30f7). The links below use the exact revision in [settings.js](../app/settings.js).

- [Spanish → English 0.3.1](https://raw.githubusercontent.com/freedict/fd-dictionaries/5bdceeac8d0dba3298c1bebe734f60d54dad30f7/spa-eng/spa-eng.tei) · GPL-2.0-or-later
- [English → Hungarian 0.2.1](https://raw.githubusercontent.com/freedict/fd-dictionaries/5bdceeac8d0dba3298c1bebe734f60d54dad30f7/eng-hun/eng-hun.tei) · GPL-2.0-or-later
- [Hungarian → English 0.4.1](https://raw.githubusercontent.com/freedict/fd-dictionaries/5bdceeac8d0dba3298c1bebe734f60d54dad30f7/hun-eng/hun-eng.tei) · GPL-2.0-only

The two Hungarian directions are also bundled. The optional Spanish → English file adds a FreeDict source alongside the built-in WikDict file. The online catalog contains dictionaries only.

## Thesaurus

The four thesaurus files list synonyms and antonyms by sense. They load automatically and are built with [build_thesaurus.py](../build_thesaurus.py) from the synonym and antonym sections of Wiktionary, through Kaikki extracts dated 30 October 2026. All four are under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

| Headword language | Wiktionary edition and Kaikki file | Sense labels | LexiCache file |
|---|---|---|---|
| English | [English Wiktionary](https://en.wiktionary.org/) · [English extract](https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl.gz) | English | [thesaurus-en.json](../app/packs/thesaurus-en.json) |
| German | [German Wiktionary](https://de.wiktionary.org/) · [German edition](https://kaikki.org/dictionary/downloads/de/de-extract.jsonl.gz) | German | [thesaurus-de.json](../app/packs/thesaurus-de.json) |
| Hungarian | [English Wiktionary](https://en.wiktionary.org/) · [Hungarian extract](https://kaikki.org/dictionary/Hungarian/kaikki.org-dictionary-Hungarian.jsonl.gz) | English | [thesaurus-hu.json](../app/packs/thesaurus-hu.json) |
| Spanish | [Spanish Wiktionary](https://es.wiktionary.org/) · [Spanish edition](https://kaikki.org/dictionary/downloads/es/es-extract.jsonl.gz) | Spanish | [thesaurus-es.json](../app/packs/thesaurus-es.json) |

German and Spanish use their native editions because those have larger synonym sections. Kaikki publishes no Hungarian edition, so Hungarian uses the English edition. English entries include terms from the Thesaurus namespace of English Wiktionary. A term from there is assigned to a sense only when Wiktextract's sense score clearly favors it. Otherwise it is listed under General.

The builder keeps headwords that appear in the bundled definition or translation packs, up to 5 MB per language. It leaves out the headword itself, links to other pages, long phrases and terms labelled obsolete, archaic, rare, dated, offensive or similar. It keeps up to 12 synonyms and 8 antonyms per sense.

```sh
python3 build_thesaurus.py kaikki.org-dictionary-English.jsonl.gz --lang en
python3 build_thesaurus.py de-extract.jsonl.gz --lang de
python3 build_thesaurus.py kaikki.org-dictionary-Hungarian.jsonl.gz --lang hu
python3 build_thesaurus.py es-extract.jsonl.gz --lang es
```

## Meaning table

[build_senses.py](../build_senses.py) turns the translation tables of English Wiktionary into a table with one row per sense, from the English-edition Kaikki extract for English dated 30 October 2026. It covers the 20,000 most common English words by [wordfreq](https://github.com/rspeer/wordfreq) and 38,617 senses. German, Spanish and Hungarian ship with the app; French, Italian, Portuguese, Dutch, Swedish, Finnish, Polish, Czech, Russian, Greek, Turkish, Japanese, Chinese (Mandarin), Korean and Arabic are optional downloads from the [meanings](../meanings/) folder of this repository. Transliterations such as Japanese romaji come from the same tables. Terms labelled archaic, obsolete, rare, vulgar or dialectal are left out. All files are under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

```sh
pip install wordfreq==3.1.1
python3 build_senses.py kaikki.org-dictionary-English.jsonl.gz --edition 2026-10-30
```

## Word card topics

The four topic files group common words by subject for **Cards → By topic**. [build_topics.py](../build_topics.py) reads the topical categories of English Wiktionary, such as Foods, Clothing or Occupations, from the per-language English-edition Kaikki extracts dated 30 October 2026. They are under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

| Headword language | Kaikki file | LexiCache file |
|---|---|---|
| English | [English extract](https://kaikki.org/dictionary/English/kaikki.org-dictionary-English.jsonl.gz) | [topics-en.json](../app/packs/topics-en.json) |
| German | [German extract](https://kaikki.org/dictionary/German/kaikki.org-dictionary-German.jsonl.gz) | [topics-de.json](../app/packs/topics-de.json) |
| Hungarian | [Hungarian extract](https://kaikki.org/dictionary/Hungarian/kaikki.org-dictionary-Hungarian.jsonl.gz) | [topics-hu.json](../app/packs/topics-hu.json) |
| Spanish | [Spanish extract](https://kaikki.org/dictionary/Spanish/kaikki.org-dictionary-Spanish.jsonl.gz) | [topics-es.json](../app/packs/topics-es.json) |

A word joins a topic when the first sense of its first entry is in one of the topic's categories, or when the entry as a whole is and no sense says otherwise. This keeps homographs such as English "will" out of Feelings. Categories that Wiktextract copies onto every sense of a long entry are ignored, and so are categories for related words such as Horses. Only words with a translation in the bundled packs are kept. They are ranked by frequency with [wordfreq](https://github.com/rspeer/wordfreq) 3.1.1, single words first, up to 80 per topic. Topics with fewer than 8 words are dropped. Coverage follows Wiktionary: some obvious words, such as English "dog", are not categorized there and are missing.

```sh
pip install wordfreq==3.1.1
python3 build_topics.py kaikki.org-dictionary-Spanish.jsonl.gz --lang es
```

Ready-made decks were also considered. Most shared Anki decks state no license, and no openly licensed Hungarian deck was found, so none is bundled. Decks under an open license can be imported as CSV or TSV.

## Grammar

The LexiCache guides for English ([grammar-en-guide.json](../app/packs/grammar-en-guide.json)), Spanish ([grammar-es-guide.json](../app/packs/grammar-es-guide.json)) and Hungarian ([grammar-hu-guide.json](../app/packs/grammar-hu-guide.json)) were written for LexiCache and are covered by the [LexiCache Free Use License](../LICENSE). Every topic is marked `"original": true`. The German LexiCache guide adapts Grimm Grammar; see below. LexiCache also contains 24 lessons adapted from [English Wikibooks](https://en.wikibooks.org/) by Wikibooks contributors. Each supplement contains six lessons. The lessons were condensed and reorganized, with new examples, under CC BY-SA 4.0. Several lessons can share a source chapter.

The course links open the books. The topic links open the source revisions used for individual lessons. Use the page history to find the original contributors.

### English

[Wikibooks course](https://en.wikibooks.org/wiki/English_Grammar) · [LexiCache lesson pack](../app/packs/grammar-en.json)

- A1 · [Pronouns and their referents](https://en.wikibooks.org/wiki/Special:PermanentLink/4652439)
- A1 · [Where adjectives go](https://en.wikibooks.org/wiki/Special:PermanentLink/4652471)
- A2 · [What adverbs modify](https://en.wikibooks.org/wiki/Special:PermanentLink/4095919)
- A2 · [Prepositions and their objects](https://en.wikibooks.org/wiki/Special:PermanentLink/4652480)
- B1 · [Joining ideas with conjunctions](https://en.wikibooks.org/wiki/Special:PermanentLink/3793412)
- B1 · [Linking verbs and action verbs](https://en.wikibooks.org/wiki/Special:PermanentLink/4652499)

### German

[Wikibooks course](https://en.wikibooks.org/wiki/German/Grammar) · [LexiCache lesson pack](../app/packs/grammar-de.json)

- A1 · [Du, ihr and Sie](https://en.wikibooks.org/wiki/Special:PermanentLink/4687156)
- A1 · [Learning noun plurals](https://en.wikibooks.org/wiki/Special:PermanentLink/4060019)
- A2 · [Modal verbs and infinitives](https://en.wikibooks.org/wiki/Special:PermanentLink/4408415)
- A2 · [Requests and commands](https://en.wikibooks.org/wiki/Special:PermanentLink/4603740)
- B1 · [Future with werden](https://en.wikibooks.org/wiki/Special:PermanentLink/4681060)
- B1 · [Connecting main clauses](https://en.wikibooks.org/wiki/Special:PermanentLink/4368949)

### Hungarian

[Wikibooks course](https://en.wikibooks.org/wiki/Hungarian) · [LexiCache lesson pack](../app/packs/grammar-hu.json)

- A1 · [Subject pronouns and emphasis](https://en.wikibooks.org/wiki/Special:PermanentLink/4478150)
- A1 · [Asking who, what and where](https://en.wikibooks.org/wiki/Special:PermanentLink/3801534)
- A1 · [Choosing a, az or egy](https://en.wikibooks.org/wiki/Special:PermanentLink/3936676)
- A2 · [Adjectives before and after nouns](https://en.wikibooks.org/wiki/Special:PermanentLink/3936676)
- A2 · [Reading compound nouns](https://en.wikibooks.org/wiki/Special:PermanentLink/4417006)
- B1 · [Generic statements with az ember](https://en.wikibooks.org/wiki/Special:PermanentLink/4417006)

### Spanish

[Wikibooks course](https://en.wikibooks.org/wiki/Spanish/Contents) · [LexiCache lesson pack](../app/packs/grammar-es.json)

- A1 · [Definite and indefinite articles](https://en.wikibooks.org/wiki/Special:PermanentLink/4659744)
- A1 · [Choosing a subject pronoun](https://en.wikibooks.org/wiki/Special:PermanentLink/3979135)
- A2 · [Spelling changes in the preterite](https://en.wikibooks.org/wiki/Special:PermanentLink/4661004)
- A2 · [Actions in progress](https://en.wikibooks.org/wiki/Special:PermanentLink/4343296)
- B1 · [Compound tenses with haber](https://en.wikibooks.org/wiki/Special:PermanentLink/4343296)
- B1 · [Passive sentences with ser](https://en.wikibooks.org/wiki/Special:PermanentLink/3294416)

A1–C2 placements are LexiCache editorial suggestions. The [Council of Europe reference descriptions](https://www.coe.int/en/web/common-european-framework-reference-languages/reference-level-descriptions) are a resource for curriculum review. LexiCache does not import a CEFR syllabus.

### Open textbook lessons

These packs adapt openly licensed learner grammars. Each lesson was condensed and rewritten in plain English from the page it links to, with new or adapted examples. Rules that the sources state incorrectly or in outdated form were corrected or left out. ShareAlike material keeps its license, and NonCommercial material may only be used noncommercially, as LexiCache itself is.

| Pack | Source | License | Lessons | Levels |
|---|---|---|---|---|
| [grammar-de-dib.json](../app/packs/grammar-de-dib.json) | [Grimm Grammar](https://coerll.utexas.edu/gg/), the reference grammar of Deutsch im Blick, COERLL, University of Texas at Austin. A structured German guide: each topic has sections, tables and examples. Three C1–C2 topics go beyond Grimm Grammar and were written for LexiCache; they are marked as such and link to the related Grimm page | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 70 | A1–C2 |
| [grammar-de-willkommen.json](../app/packs/grammar-de-willkommen.json) | [Willkommen: Deutsch für alle](https://pressbooks.openeducationalberta.ca/willkommen-deutsch/), Claudia Kost and Crystal Sawatzky, University of Alberta (2021 EPUB edition) | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) | 17 | A1–B1 |
| [grammar-es-trayectos.json](../app/packs/grammar-es-trayectos.json) | [Trayectos](https://trayectosoer.org/), COERLL, University of Texas at Austin | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); some sections adapted from Spanish Grammar in Context, CC BY-NC-SA 4.0 | 16 | A1–A2 |
| [grammar-es-sgic.json](../app/packs/grammar-es-sgic.json) | [Spanish Grammar in Context](https://grammar.spanishintexas.org/), COERLL, University of Texas at Austin | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) | 16 | A1–B2 |
| [grammar-en-explorations.json](../app/packs/grammar-en-explorations.json) | [Explorations 1: Grammar for the Experienced Beginner](https://openoregon.pressbooks.pub/explorations1/), Caisse, Rueda and Emens-Hesslink, Open Oregon | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) | 14 | A1–A2 |
| [grammar-en-beginning.json](../app/packs/grammar-en-beginning.json) | [ESL Grammar: The Way You Like It](https://human.libretexts.org/Bookshelves/Languages/English_as_a_Second_Language/ESL_Grammar_The_Way_You_Like_It_(Bissonnette)), Don Bissonnette, LibreTexts | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) | 14 | A1–B1 |
| [grammar-en-academic.json](../app/packs/grammar-en-academic.json) | [Advanced Academic Grammar for ESL Students](https://open.umn.edu/opentextbooks/textbooks/1074), Rebecca Al Haider, Reedley College. Only the author's own CC BY sections were used | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 14 | B1–C1 |
| [grammar-hu-ginever.json](../app/packs/grammar-hu-ginever.json) | [Hungarian Grammar](https://www.gutenberg.org/ebooks/76725), C. A. Ginever and I. de Györy Ginever (1909), Project Gutenberg. Spelling, forms and examples modernized | Public domain in the USA | 16 | A1–B2 |

The Hungarian book is public domain in the United States. Its status elsewhere depends on local law. No openly licensed modern Hungarian learner grammar was found; Wikibooks Hungarian is incomplete.

## Updating the register

When adding or replacing data, update this page and the [distribution notices](../app/packs/PACKS.md#upstream-sources-and-notices). Include the publisher, original contributors, language direction, revision or release, download URL, license and any transformations. Retain the source archives and license text required for redistribution. See the [authoring guide](CREATING_PACKS.md) for a review checklist.
