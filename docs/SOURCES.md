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
| English → Hungarian | [FreeDict](https://freedict.org/) · [eng-hun 0.2.1](https://download.freedict.org/dictionaries/eng-hun/0.2.1/freedict-eng-hun-0.2.1.src.tar.xz) | GPL-2.0-or-later |
| Hungarian → English | [FreeDict](https://freedict.org/) · [hun-eng 0.4.1](https://download.freedict.org/dictionaries/hun-eng/0.4.1/freedict-hun-eng-0.4.1.src.tar.xz) | GPL-2.0-only |
| German ↔ Hungarian | [German Wiktionary](https://de.wiktionary.org/) · [Kaikki German edition](https://kaikki.org/dictionary/downloads/de/de-extract.jsonl.gz) | CC BY-SA 4.0 |
| Spanish ↔ Hungarian | [Spanish Wiktionary](https://es.wiktionary.org/) · [Kaikki Spanish edition](https://kaikki.org/dictionary/downloads/es/es-extract.jsonl.gz) | CC BY-SA 4.0 |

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

## Grammar

LexiCache contains 73 original topics in [grammar.js](../app/grammar.js) and [guide.js](../app/guide.js), plus 24 lessons adapted from [English Wikibooks](https://en.wikibooks.org/) by Wikibooks contributors. Each supplement contains six lessons. The lessons were condensed and reorganized, with new examples, under CC BY-SA 4.0. Several lessons can share a source chapter.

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

## Updating the register

When adding or replacing data, update this page and the [distribution notices](../app/packs/PACKS.md#upstream-sources-and-notices). Include the publisher, original contributors, language direction, revision or release, download URL, license and any transformations. Retain the source archives and license text required for redistribution. See the [authoring guide](CREATING_PACKS.md) for a review checklist.
