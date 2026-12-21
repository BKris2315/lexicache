# Contributing to LexiCache

LexiCache is a multilingual pocket dictionary and grammar reference. Language expertise, accessibility testing, documentation and code contributions are welcome. You can try the shared interface with Python alone.

```sh
python3 -m http.server 18372 --directory app --bind 127.0.0.1
```

Open [the local preview](http://127.0.0.1:18372/). See [developer setup](docs/DEVELOPMENT.md) for native builds and tests.

[Create a dictionary or grammar pack](docs/CREATING_PACKS.md) · [Current dictionary and grammar sources](docs/SOURCES.md)

## How to help

- **Dictionary corrections.** Include the source language, target language, spelling, sense and a short example. Identify the pack and its upstream entry. If a generated file is incorrect, fix the converter or source so rebuilding preserves the correction.
- **Grammar.** Start with a rule that helps a returning learner. Follow with a natural example, a translation if needed and a beginner explanation. Explain the proposed level and any regional variation. A suggested CEFR placement is a reviewable editorial choice.
- **New languages and data.** Provide a small redistributable sample, upstream download, version, authors, license and conversion instructions. Check the [pack guide](app/packs/PACKS.md). Keep differently licensed materials separate. Only include content you can share under the specified terms.
- **Platform testing.** Include OS and renderer versions, the selected language pair, steps to reproduce, expected result and actual result. Remove personal searches and device details from screenshots.

## Submitting changes

Create a topic branch from main, keep changes focused and run the relevant checks in the developer guide. Add a regression test for importer or lookup changes. For interface work, check light and dark themes at phone and desktop widths. Describe any untested platforms, new dependencies and changes to package size or data rights.

When a shared remote is configured, send a pull request. For local collaboration, `git format-patch -1` exports your last commit. Keep credentials, signing files and generated installations out of Git. Avoid attaching private dictionaries to bug reports.

Submit original code and documentation under the [LexiCache Free Use License 1.1](LICENSE). You retain copyright. The license is noncommercial, so contributions may not be sold or used in commercial products under these terms. The project is source-available and accepts free community forks. Data contributions retain their stated licenses. See [third-party notices](THIRD_PARTY.md).
