# Third-party notices

- Data attribution, original files, transformation notes and redistribution terms are in [PACKS.md](app/packs/PACKS.md). The FreeDict source archives, GPL text and converter are in [app/sources](app/sources).
- [fflate 0.8.2](https://www.npmjs.com/package/fflate/v/0.8.2) by Arjun Barrett, MIT. The unmodified UMD build is in app/vendor/fflate.js with its [license](app/vendor/fflate.LICENSE).
- [fzstd 0.1.1](https://www.npmjs.com/package/fzstd/v/0.1.1) by Arjun Barrett, MIT. The unmodified UMD build is in app/vendor/fzstd.js with its [license](app/vendor/fzstd.LICENSE). It decompresses Anki 2.1.50+ collections.
- [xz-decompress 0.2.3](https://www.npmjs.com/package/xz-decompress/v/0.2.3), MIT, built on xzwasm (MIT), xz-embedded (public domain) and walloc (MIT). The unmodified build is in app/vendor/xz-decompress.js with its [notice](app/vendor/xz-decompress.LICENSE). It unpacks FreeDict's .tar.xz downloads.
- [sax 1.4.3](https://www.npmjs.com/package/sax/v/1.4.3), Blue Oak Model License 1.0.0. The unmodified browser script is in app/vendor/sax.js with its [license](app/vendor/sax.LICENSE.md).
- [Microsoft.Web.WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4022.49) is restored for Windows builds. Its LICENSE and NOTICE files accompany the Windows executable. The WebView2 runtime is installed separately.
- Linux uses system Python, GTK, PyGObject and WebKitGTK. Android uses the installed Android WebView. The optional Qt prototype has its own dependencies in requirements-desktop.txt.
