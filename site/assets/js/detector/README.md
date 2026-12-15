# Detector bundle

Built output, not source: do not edit these files by hand.

- `detector.min.js`: the rule-based detection and redaction of Insusty
  Privacy Coach, as one minified ES module for the try-it box
  (`../detector-worker.js`). It exports `categories`, `addressCountries`,
  `defaultSettings()` (the extension's defaults), `configure(settings)` and
  `redact(text)`. Private AI (the on-device model) is not included.
- `THIRD_PARTY_NOTICES.txt`: the licences of what the bundle includes.

## Provenance

- Source: the private repository `InsustyPromptCoach`, commit `183f230`.
- Built with: `node tools/build-detector.mjs <checkout> 183f230` (esbuild
  0.28.1, minified, no source map).
- Size: 373409 bytes; SHA-256 `4536ba491c51c2370c0bee52a8fe633cdb8c5d26ff9ff2ffc24ed95e42d2c5dc`.
- Bundled packages: `addressit`, `cog`, `ibantools`, `libphonenumber-js`, `stdnum`, `validator`.
