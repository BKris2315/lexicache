# LexiCache

An offline pocket dictionary prototype. Search for a word as you encountered it, see its base form and meaning, then check the conjugation or a short grammar note. Definitions are in English. The repository name is `lexicache`.

![Hungarian translation lookup in LexiCache](translations-preview.png)

[Create a dictionary or grammar pack](docs/CREATING_PACKS.md) · [Current dictionary and grammar sources](docs/SOURCES.md)

## Quick start

| Platform | Run a build | Build from source |
|---|---|---|
| Windows x64 | Extract LexiCache-Windows-x64.zip and launch LexiCache.exe. Keep the folder together. Requires .NET Framework 4.8 and WebView2. | `python package_windows.py` |
| Android 8+ | Install LexiCache-Android.apk (signed with a development key). Use an up-to-date Android System WebView. | `python3 package_android.py` |
| Linux | Install lexicache-linux.deb or launch `./linux.py` with GTK and WebKitGTK installed. | `python3 package_linux.py` |

Builds go to `dist/`. The Git repository contains source and data. There is no public release URL yet. The workflow in [.github/workflows/build.yml](.github/workflows/build.yml) builds test artifacts when run on GitHub Actions.

Choose the sliders icon **Settings** in the header to import a local file or download a community dictionary. Under **Settings → Packs** you can install the bundled definition dictionaries without internet access and save individual language files. Saved files can be moved between platforms. Bookmarks and installed imports stay on the current device.

[Developer setup and architecture](docs/DEVELOPMENT.md) · [Contributing](CONTRIBUTING.md) · [Format and license guide](app/packs/PACKS.md)

## Language pairs and downloads

Choose **From** and **To** in Dictionary. All 12 directions between Hungarian, English, German and Spanish load automatically. Other languages appear as soon as you install a dictionary for them, for example a Finnish–French file from FreeDict, WikDict or a TSV list. Use **To → All** for every distinct translation of the headword. Use **From → All** to include other languages with the same spelling. Choose the same language twice for definition-only lookup. Use ⇄ to exchange the two selectors.

Try **ház** with Hungarian selected and the target set to All. Tap **Haus** to look it up in German. Each direction has different coverage. Terms are grouped by headword across senses. A reverse lookup may have different results.

Below the definitions, **Synonyms and antonyms** lists similar and opposite words for each sense, from Wiktionary.

**More dictionaries:** Settings lists all of FreeDict's roughly 350 dictionaries for one-tap install, and imports FreeDict's .tar.xz downloads (TEI, dictd and StarDict) as they come. **Settings → Packs → Get more from free sources** links to dictionary, thesaurus, grammar and Anki deck downloads.

**Cards** turns words into flashcards. Build a deck from one of about 28 topics, at random, from your saved words, or add words one by one with **+ Card** on any entry. Study a few minutes a day: cards you know come back less often. Decks import and export as CSV or TSV, which also works with Anki. See the [card guide](app/packs/PACKS.md#word-cards). Tap one to look it up. The [source register](docs/SOURCES.md#thesaurus) explains how the thesaurus files are built.

[Format guide, converters and upstream sources](app/packs/PACKS.md) · [JSON Schema](app/packs/lexicache.schema.json)

| From | To Hungarian | To English | To Spanish | To German | Grammar | Thesaurus |
|---|---|---|---|---|---|---|
| Hungarian | [Definitions](app/packs/hu.json) | [HU → EN](app/packs/hu-en.json) | [HU → ES](app/packs/hu-es.json) | [HU → DE](app/packs/hu-de.json) | [HU](app/packs/grammar-hu.json) | [HU](app/packs/thesaurus-hu.json) |
| English | [EN → HU](app/packs/en-hu.json) | [Definitions](app/packs/en.json) | [EN → ES](app/packs/en-es.json) | [EN → DE](app/packs/en-de.json) | [EN](app/packs/grammar-en.json) | [EN](app/packs/thesaurus-en.json) |
| Spanish | [ES → HU](app/packs/es-hu.json) | [ES → EN](app/packs/es-en.json) | [Definitions](app/packs/es.json) | [ES → DE](app/packs/es-de.json) | [ES](app/packs/grammar-es.json) | [ES](app/packs/thesaurus-es.json) |
| German | [DE → HU](app/packs/de-hu.json) | [DE → EN](app/packs/de-en.json) | [DE → ES](app/packs/de-es.json) | [Definitions](app/packs/de.json) | [DE](app/packs/grammar-de.json) | [DE](app/packs/thesaurus-de.json) |

The desktop Packs page provides individual downloads. Run `python3 package_packs.py` to recreate the ZIP. Use Settings to select one JSON pack inside the ZIP. Run `python3 tests/check_schema.py` with jsonschema 4.x installed to check all shipped files and documentation examples.

## Offline behavior

Definitions, translations, bookmarks and lessons work offline once installed. Only the optional download catalog, external citations and the first browser preview load need a network connection. The app stores imports in IndexedDB and preferences and bookmarks in localStorage. Each host has its own profile. The system renderer and shared libraries are separate from the application files.

Use the moon or sun in the header to change themes. LexiCache starts with the system preference and remembers your override.

## Translate

The Translate page translates sentences and longer text. Switch between Offline and Online at the top.

- **Offline** uses Mozilla's Firefox Translations engine (Bergamot), which ships with the app (5 MB). Each language direction downloads once from Mozilla's public model registry, about 36 MB, and then works without internet. About 50 languages are available. Pairs without a direct model go through English. Downloaded directions are listed on the page and can be removed.
- **Online** opens Google Translate in your browser with the text filled in. The text is sent to Google.
- **Desktop apps only** (Linux and Windows) can also choose a larger offline engine: Opus-MT (100–200 MB per direction, Apache-2.0 / CC BY 4.0), M2M100 418M (about 640 MB once, MIT, 100 languages) or NLLB-200 distilled 600M (about 900 MB once, CC BY-NC 4.0, noncommercial). They run with Transformers.js, which downloads from jsDelivr on first use and is checked against pinned SHA-256 hashes. Models come from Hugging Face. Everything is stored on the device. Phones keep only the small default engine.

The browser preview supports Online mode only, because Mozilla's model storage does not allow browser downloads.

## Listening and voice input

Speaker buttons read headwords, translations and translator text aloud. Microphone buttons in the search bar and the translator take spoken input.

- **Android** uses the phone's own text-to-speech voices and speech recognition. Both work offline once a language is downloaded on the phone. Settings → Speech shows each language's status, with buttons to install voices and download offline voice input. The app also reminds you when a language is missing. Voice input asks for microphone permission on first use.
- **Windows** reads aloud with the installed Windows voices. Add languages in Windows Settings → Time & language → Speech.
- **Linux** reads aloud through speech-dispatcher (`spd-say`), usually with espeak-ng voices.
- **Desktop apps** (Linux and Windows) can switch to natural Piper voices in Settings → Speech, about 60 MB per language, and take voice input with Whisper small (about 250 MB) or base (about 80 MB). They download on first use and then run offline.
- The browser preview reads aloud with the browser's voices, where available, and has no voice input.

## Grammar library

Open Grammar directly and select a language. Topics are listed by title and open when tapped; **All** groups them by area, and A1 through C2 narrow the list. The app remembers both choices. Dictionary entries have a separate Grammar tab for word-specific notes and a link into the full language guide.

Each language has a **LexiCache guide**, the first source in the Source menu: a structured reference grammar in which every topic opens into headed sections, tables and examples, with summary topics ("… at a glance") for tenses, moods, pronouns, articles and cases, word order and more. The English, Spanish and Hungarian guides were written for LexiCache; the 70-topic German guide adapts Grimm Grammar (Deutsch im Blick, CC BY 4.0). Eleven more packs add lessons adapted from openly licensed textbooks and grammars: Willkommen for German, Trayectos and Spanish Grammar in Context for Spanish, three open ESL textbooks for English, a modernized edition of Ginever's public-domain Hungarian grammar, and four Wikibooks supplements. Each adapted lesson names its source and license and links to the page it adapts. See the [source register](docs/SOURCES.md#grammar). Suggested levels are editorial estimates. A complete curriculum requires language-specific review against [reference level descriptions](https://www.coe.int/en/web/common-european-framework-reference-languages/reference-level-descriptions). Prioritize Spanish. Track coverage of sentence structure, questions, negation, agreement, pronouns, tense, aspect, mood, subordination and register at each relevant level. Keep lessons short with a rule, an example and an English translation where needed.

## Browser preview

From the repository directory, using Python 3.10 or later, run

```sh
python3 -m http.server 18372 --bind 127.0.0.1 --directory app
```

On Windows use `py -3` in place of `python3`. Open [the local app](http://127.0.0.1:18372/). The browser preview needs only Python’s standard library.

- Try **anduve**, **ging**, **went** and **erdők**. The first 17 entries are hand-written demonstrations. Only andar has an illustration.
- Open **Settings → Packs** and install the **Spanish dictionary**. Search **hice** or **fui**. Look at both ir and ser for the latter. The 5,000 Spanish records include different senses and parts of speech for some headwords. Imported verbs display the source's grammatical tags.
- Save a word. Once the service worker activates, reload offline at the same address. Packs live in IndexedDB and bookmarks in localStorage. Browser eviction or clearing site data can remove them.
- Use the Wiktionary link to open an online entry. Queries stay local until you click that link. No remote lookup API or analytics.

Serve the contents of `app/` over HTTPS for other devices. Open that URL in an install-capable browser and use its install option. A phone's localhost points to the phone itself. This is a progressive web app targeting Windows, Linux and Android. The desktop application above uses the same local assets. Increment the shell version in `app/sw.js` when shipping changes to cached files.

## Optional definition dictionaries

Open Settings → Packs and choose Install pack. The desktop app ships with every file, so activation works without a connection. The browser preview fetches the bilingual and grammar data on first load, and optional definition files on first install. Removing a pack clears the indexed copy and retains the original desktop file.

| Language | Headwords | Entries |
|---|---:|---:|
| Spanish | 4,199 | 5,000 |
| English | 2,330 | 5,000 |
| German | 3,314 | 3,601 |
| Hungarian | 3,338 | 3,923 |

These are partial dictionaries. Counts distinguish spelling from part of speech. To rebuild with [build_catalog.py](build_catalog.py), install wordfreq==3.1.1 in a build environment, then run `python3 build_catalog.py /path/to/samples`. Use complete JSONL lines from the start of each English-edition Kaikki compressed extract. The files used here were lexicache-English.jsonl (17,358 lines), lexicache-Spanish.jsonl (18,730), lexicache-German.jsonl (16,235) and lexicache-Hungarian.jsonl (12,812). Later dumps may differ. The script prioritizes common words within those samples using [wordfreq by Robyn Speer](https://github.com/rspeer/wordfreq), merges identical headword and part-of-speech pairs and exports alphabetically without frequency scores.

## Build a small pack

Download a per-language English Wiktionary extract from [Kaikki](https://kaikki.org/dictionary/) as JSONL or JSONL.gz. For example, use the [Spanish compressed extract](https://kaikki.org/dictionary/Spanish/kaikki.org-dictionary-Spanish.jsonl.gz). The language code describes the headwords. Use the English edition for English glosses.

```sh
python3 build_pack.py kaikki.org-dictionary-Spanish.jsonl.gz personal.json --lang es --words spanish.txt
python3 -m unittest discover -s tests
```

Import the resulting file in **Settings**. For English, German or Hungarian use the matching file and en, de or hu. Omit --words for the first 1,000 eligible records or choose --limit up to 5,000. The file cap is 10 MB. The builder reads one record at a time, skips form-only senses and keeps up to 12 glosses. The word list uses whitespace separators and only supports single words. Full datasets can contain homonyms, unexpected tags and sensitive vocabulary. Review packs before publishing.

## Data credits and licensing

The [LexiCache Free Use License 1.1](LICENSE) permits personal, educational and community use, free forks and collaboration with open-source projects. LexiCache is noncommercial: it may not be sold or built into a paid or otherwise commercial product or service, including subscriptions and bundles. It is source-available. The noncommercial restriction means it does not meet the [Open Source Definition](https://opensource.org/osd). Open-source projects must preserve the terms for LexiCache components. They cannot simply relicense them under their own terms.

Because LexiCache is noncommercial, it can include learning materials under Creative Commons NonCommercial licenses. Those materials keep their own licenses and credits.

The license applies to original project materials. Previously granted MIT permissions remain in effect for copies received under those terms, and version 1.0 remains in effect for copies received under it. Imported dictionaries, grammar adaptations and vendor libraries retain their own licenses. See [third-party notices](THIRD_PARTY.md).

See the [source notices](app/packs/PACKS.md#upstream-sources-and-notices) for WikDict, FreeDict, native-edition Kaikki and Wikibooks data. FreeDict dictionaries retain their GPL licenses and source archives.

Each version 1 dictionary adapts text by [English Wiktionary contributors](https://en.wiktionary.org/) under [Creative Commons Attribution-ShareAlike 4.0](https://creativecommons.org/licenses/by-sa/4.0/), via [Kaikki](https://kaikki.org/dictionary/Spanish/) and [Wiktextract](https://github.com/tatuylonen/wiktextract). Each entry links to its source page with contributor history. The builder selects glosses and groups inflections by grammatical tags. The adapted pack is distributed under the same CC BY-SA 4.0 license. Keep these credits and license links with redistributions. See [Wiktionary copyright information](https://en.wiktionary.org/wiki/Wiktionary:Copyrights).

The older 64-entry spanish.json test fixture used the first 6,042 complete records from the Spanish archive served with a Last-Modified date of 30 October 2026, filtered by spanish.txt. Rebuilding against a newer or complete dump may yield additional records. The builder assumes this source and license. Do not feed unrelated databases into it.

## Contributing

For a lookup issue, include the language, typed form, expected lemma and a link to the source entry. For grammar changes, include a short example and translation. Add a regression test for importer changes. Check narrow screens and offline reloads before changing the interface.

Priorities for a larger release

1. Test one language deeply with native speakers. Distinguish exact spellings from accent-insensitive fallback, disambiguate homographs and group tagged forms by mood, tense and person.
2. Replace the in-memory scan with a persistent index mapping each spelling to all matching entries. Benchmark startup, disk use and search on Android before expanding to entire dictionaries.
3. Add sense-specific translations and synonyms with independent source credits. A definition in English is only one part of a bilingual entry.
