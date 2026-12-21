# Developing LexiCache

[Create a dictionary or grammar pack](CREATING_PACKS.md) · [Current dictionary and grammar sources](SOURCES.md)

## Start with the shared application

Use Python 3.10+ and a recent browser. The interface is plain JavaScript with no npm build step. From the repository root run

```sh
python3 -m http.server 18372 --directory app --bind 127.0.0.1
```

Open [the preview](http://127.0.0.1:18372/). The first load reads the offline catalog. In development, use a fresh browser profile or unregister the service worker when testing changed cached assets. Increment the cache version in app/sw.js for releases. In Windows commands, use python or py -3 where appropriate.

## Naming and upgrade compatibility

Use `lexicache` for the repository and Linux command, and **LexiCache** for the visible product name. Keep the existing `folio` database, `folioSaved` bookmark key, Linux data directory, Qt profile, Windows origin and WebView2 profile, and Android package ID stable. Changing these identifiers can orphan installed packs and bookmarks. Android builds move an existing `build/folio-debug.jks` to `build/lexicache-debug.jks` when the new key is absent.

## Project map

| Path | Responsibility |
|---|---|
| app/index.html, style.css | Layout, controls, responsive design and themes |
| app/app.js | Search, results, definitions, conjugation, bookmarks and IndexedDB |
| app/resources.js | Version 2 validation, spelling index, translation grouping, lessons |
| app/settings.js | File picker, conversion options, pinned downloads and export |
| app/formats.js | Text, XML and archive decoders, normalization and final validation |
| app/vendor | Vendored browser scripts with license notices |
| app/starter.js, grammar.js, guide.js | Original content |
| app/catalog.js, packs, sources | Generated definition metadata, data and attribution |
| build_pack.py, build_catalog.py, build_translations.py | Python data preparation |
| linux.py, platforms | Native hosts for the shared assets |
| package_*.py | Native builds and pack ZIP creation |

The interface loads built-in version 2 resources from local files, builds a sorted prefix index and adds imported resources from the packs store in the folio IndexedDB database. Each installation is keyed by name. A validated write replaces that name, then refreshes the in-memory indexes. Avoid renaming profile directories, virtual origins or the database without a migration. Browser storage and desktop profiles are independent. Bookmark and theme settings use localStorage.

## Build targets

### Linux

Install Python 3, PyGObject, GTK 3, WebKitGTK 4.1 or 4.0 with introspection bindings, and dpkg-deb. For Ubuntu 24.04 the packages include python3-gi, gir1.2-gtk-3.0, gir1.2-webkit2-4.1 and dpkg. Use the distribution Python for GTK.

```sh
./linux.py
python3 package_linux.py
/usr/bin/python3 -m tests.linux_smoke --packaged
```

Keep dist/LexiCache together or install dist/lexicache-linux.deb. The smoke test opens a window and uses a temporary profile. For headless Linux use xvfb-run -a. The legacy desktop.py and package_desktop.py target Qt WebEngine and require requirements-desktop.txt. They are separate from the slim system-renderer builds.

### Windows x64

Install Python 3 and the .NET 8 SDK. Restore uses NuGet for Microsoft.NETFramework.ReferenceAssemblies and WebView2. LEXICACHE_NUGET_SOURCE can point to an offline feed. The target uses the .NET Framework 4.8 runtime. The [Microsoft WebView2 runtime](https://developer.microsoft.com/microsoft-edge/webview2/) must be installed before offline use.

```powershell
python package_windows.py
Expand-Archive dist/LexiCache-Windows-x64.zip -DestinationPath dist/test-win
& .\dist\test-win\LexiCache\LexiCache.exe
```

The host maps app/ to https://folio.invalid, keeps its profile in LocalAppData/Folio/WebView2, uses native open and save dialogs and sends external HTTPS links to the system browser. The ZIP is unsigned. Preserve the DLLs, runtimes folder, license notices and app folder. Cross-compiling on Linux tests compilation and archive contents only.

### Android

Use a JDK with javac and keytool (11 or 17), Python 3 and Android SDK platform 35 plus build-tools 35.0.0. Set ANDROID_HOME to the SDK root. Install SDK components using Android Studio or sdkmanager. LEXICACHE_ANDROID_JAR and LEXICACHE_BUILD_TOOLS optionally override the platform jar and tools directory.

```sh
sdkmanager "platforms;android-35" "build-tools;35.0.0"
python3 package_android.py
adb install -r dist/LexiCache-Android.apk
```

The Python build invokes javac, D8, aapt2, zipalign and apksigner directly. The package ID is org.foliodict.app. Minimum Android API 26, target 35. Use a current Android System WebView. The host serves packaged assets under https://appassets.androidplatform.net/, permits the FreeDict download path and opens other HTTPS links outside LexiCache. Native file handling uses ACTION_OPEN_DOCUMENT and ACTION_CREATE_DOCUMENT. No broad storage permission is needed.

This build uses a generated test-only key in build/lexicache-debug.jks. Keep that file for updates during testing. Builds from different keys cannot update each other in place. Export user files before uninstalling. A store release needs a maintained release key, version policy, on-device QA and signing outside this debug build. Never commit signing keys.

## Add a pack or format

1. Read [PACKS.md](../app/packs/PACKS.md). Choose definitions, directional translations or grammar as the storage representation. Document source, license, attribution and changes.
2. For a new input format, implement a decoder in formats.js. Return plain data, then run validatedPack before saving. Keep archive limits and reject unsupported variants explicitly. Use text rendering for imported data and validate any source URL. Avoid inserting user-supplied markup.
3. Update settings.js, the file accept list and the format guide. For a remote entry, pin an immutable file with HTTPS, CORS support and a known license. Verify access from each host. A new domain requires review of Android request handling. Keep downloadable packages separate from code.
4. Add small synthetic test files or in-memory fixtures, including an invalid sample. Check duplicate entries, Unicode, import replacement, removal, persistence after restart and JSON export.
5. For a new language, update codes, languages, grammar level data, starter forms and storage schema. Extend resource discovery and service-worker paths together. Review diacritics, capitalization and writing direction with speakers.
6. If changing build_translations.py, synchronize its redistribution copy under app/sources. The Python tests check that they match.

## Checks before a pull request

```sh
python3 -m unittest discover -s tests
python3 package_packs.py
node tests/formats.mjs
python3 tests/check_schema.py
```

Use Node 22+ for the format tests and install jsonschema 4.x for the optional schema check. Run the pack builder before the Node tests because they read the generated ZIP. The automated Linux host test exercises every language direction, the All option, grammar levels, invalid updates and the Settings CSV picker. The optional GitHub Actions workflow builds artifacts on Linux, Windows and Android build runners. It does not publish releases.

For native QA, start offline, search ház with To All, switch to a single target, activate a definition pack, save a bookmark and restart. Import a two-column TSV and a grammar pack. Download the small FreeDict Spanish file while online, then verify it offline. Save the converted JSON through the system picker, cancel a second save and reimport the saved file. Test dark mode, keyboard navigation, small screens and interrupted downloads. Check app storage use and startup on a lower-memory device.
