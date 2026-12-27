# Create a LexiCache dictionary or grammar pack

You can make a bilingual dictionary with a spreadsheet or write a grammar lesson in a plain-text editor. No coding or Git account is needed to try a pack in LexiCache. Start with one of these files and keep a copy of your work outside the app.

| What you want to make | Start with | How to check it |
|---|---|---|
| A class vocabulary list | [English → Hungarian CSV](examples/school-en-hu.csv) | Search for **class timetable** |
| A bilingual dictionary with credits | [The same list as LexiCache JSON](examples/school-en-hu.json) | Look for both Hungarian alternatives |
| A selection of definitions and verb forms | [Spanish verbs JSON](examples/verbs-es.json) | Search for **hice** and open **hacer** |
| A grammar lesson | [German A1 grammar JSON](examples/grammar-de-a1.json) | Open **Grammar → German → A1** |

Download the raw file if your repository viewer displays a preview. Use **Settings → Import a file**, select it, then choose **Install selected file**. For CSV, set **From** to English and **To** to Hungarian first. JSON files already contain their language settings. The CSV and translation JSON above demonstrate the same content, so try one at a time.

## Make your first dictionary in a spreadsheet

1. Choose one direction and a small topic. For a class project, try ten words people might need on their first day at school.
2. Put `word` in the first cell and `translation` in the second. Enter one expression and its translation per row. Write the actual expression a learner would search for.
3. Repeat a word on another row for an alternative translation. Keep source notes, reviewer comments and example sentences on a separate sheet. LexiCache reads every extra data column as another translation.
4. Export just the vocabulary sheet as **CSV UTF-8** with commas, or **TSV** with tabs. A spreadsheet workbook such as .xlsx cannot be imported directly. If your spreadsheet uses semicolons for CSV, choose TSV.
5. In Settings, choose the two languages and fill in the author, license and source link when available. Install the file, then search in Dictionary with the same pair selected. Under **Settings → Installed imports**, use **Save JSON** to share a copy that includes the language pair and credits.

For example, the last two rows below produce one entry with two alternatives.

```csv
word,translation
school bag,iskolatáska
pencil case,tolltartó
class timetable,órarend
class timetable,órabeosztás
```

**Check the direction.** To help Hungarian speakers look up *órarend*, prepare a second file with Hungarian in the first column and English in the second. Review each reverse translation. For instance, *órarend* can be translated as *timetable* without the extra word *class* in many contexts.

### Editing dictionary JSON directly

Copy [school-en-hu.json](examples/school-en-hu.json). Keep `version` at 2 and `kind` at `translations`. Set `lang` to the source language and `target` to the destination. Supported codes are `en`, `de`, `es` and `hu`. Replace the sample credits with your own. A private word list can use `null` for the URL.

Write each headword once in `entries`, with all its alternatives inside square brackets. Keep the brackets even for one translation. A second identical JSON key can silently erase the first list. LexiCache combines translations across senses, so use a phrase like *river bank* when *bank* alone would be ambiguous. Keep capital letters and accents, especially in German nouns and Hungarian vowels.

### Creating a definition and verb-form pack

The current definition format, version 1, is specific to **English Wiktionary via Kaikki**. LexiCache automatically credits Wiktionary and links to the entry. For a custom selection, download a definition JSON from **Packs** and copy the entries you need into a new file, preserving the metadata. The [Spanish example](examples/verbs-es.json) selects one meaning and one form each from the bundled [Spanish pack](../app/packs/es.json). It adapts [comer](https://en.wiktionary.org/wiki/comer) and [hacer](https://en.wiktionary.org/wiki/hacer) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Keep the dictionary form in `word`, definitions in `senses`, and grammatical labels mapped to lists of spellings in `forms`. For a verb, keep `pos` set to `verb`. Select Spanish on both sides of the search bar to check the definition and inflections without a translation filter. For larger selections, use the [Python conversion instructions](../app/packs/PACKS.md#convert-an-english-edition-kaikki-extract).

**Writing your own definitions?** Keep the headword, part of speech, sense, example, forms, author and source in a separate editorial file. Share a small sample with maintainers for format development. LexiCache cannot currently import independently authored definitions with their own credits. Never label them as Wiktionary data.

## Write a grammar lesson

Copy [grammar-de-a1.json](examples/grammar-de-a1.json) into a plain-text editor. The example adapts a [Wikibooks lesson on personal pronouns](https://en.wikibooks.org/wiki/Special:PermanentLink/4687156) with a new scenario. For your own lesson, change the language, source, license and lesson URL. Choose one narrow learning goal, such as asking one friend or several friends to join a game.

| Field | What the learner needs |
|---|---|
| `level` | One suggested level from A1, A2, B1, B2, C1 or C2. Record your reasoning in review notes. |
| `title` | A searchable topic or a specific task. |
| `summary` | A returning learner should be able to apply the rule from this alone. Include the key condition and the form it selects. |
| `example` | A short, natural example. A pair of examples can isolate one change. |
| `translation` | An English rendering that preserves the distinction. Use `""` when no translation is needed. |
| `detail` | A beginner's walkthrough. Define unfamiliar terms, show how to form the example, and explain one likely mistake or exception. |
| `url` | A working HTTPS link to the lesson source or your own published material. Each lesson needs one. A stable revision helps reviewers. |

For the German example, simply saying *du and ihr both mean you* leaves the learner guessing. The summary gives the choice and endings. The example contrasts *Spielst du mit?* and *Spielt ihr mit?* The expanded explanation shows how to build both questions from the same stem.

To add another topic, copy the whole lesson object inside `lessons` and put a comma **between** the objects. Keep one language per file. Use separate files if the authorship or licensing differs. Imported lessons appear after the built-in topics for that level. Tap the lesson's title to open it and check the detailed explanation. For a longer topic with headed sections, tables and examples, see the `sections` format in the [pack format guide](../app/packs/PACKS.md#version-2--grammar).

## Review and share

For a classroom exercise, have one student write the entries and a partner test them without seeing the source sheet. Ask the partner to find a term with an accent, explain the difference between two alternatives, and make a new sentence from the grammar summary. Then have a beginner try the detailed explanation. Record where they needed help.

For a professional submission, include a short note alongside the importable file. A useful note covers the following.

- **Scope.** Language direction, regional variety, audience, proposed level and any excluded senses.
- **Provenance.** Authors, source links and revisions, license, permissions, and how the material was selected, translated or edited. Consult the [current source register](SOURCES.md) for examples.
- **Review.** Reviewer or review status, ambiguous entries, known gaps, and a few searches with expected results. Include the editable source and conversion command for generated packs.
- **Delivery.** Pack filename, release date or revision, counts and changes since the last version. Keep private details and student names out of public packages unless cleared for publication.

Use a consistent filename when updating a local import. A new filename creates a second import and may duplicate grammar lessons. To keep a backup, save a copy elsewhere before replacing it. Test in a clean profile if an existing dictionary already supplies the same word. Check the source line to confirm which pack contributed the result.

Before sharing, open the JSON again in LexiCache. Verify that accents survived, that every example matches its rule and that the credits reflect the actual source. The [format reference](../app/packs/PACKS.md) lists file limits and troubleshooting details. See [Contributing](../CONTRIBUTING.md) for submitting a reviewed pack. The sample school vocabulary uses the [LexiCache Free Use License](../LICENSE). The two adapted JSON examples retain CC BY-SA 4.0. Choose appropriate credits and licensing for your own material.
