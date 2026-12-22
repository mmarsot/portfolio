# Detector bundle

Built output, not source: do not edit these files by hand.

- `detector.min.js`: the rule-based detection and redaction of Insusty
  Privacy Coach, as one minified ES module for the try-it box
  (`../detector-worker.js`). It exports `categories`, `addressCountries`,
  `defaultSettings()` (the extension's defaults), `configure(settings)` and
  `redact(text)`. Private AI (the on-device model) is not included.
- `THIRD_PARTY_NOTICES.txt`: the licences of what the bundle includes.

## Provenance

- Source: the private repository `InsustyPromptCoach`, commit `7170212`.
- Built with: `node tools/build-detector.mjs <checkout> 7170212` (esbuild
  0.28.1, minified, no source map).
- Size: 374653 bytes; SHA-256 `b72321e8f54a8745ed58dfe56a127b817741609aea493f49c8b8b902cb88985b`.
- Bundled packages: `addressit`, `cog`, `ibantools`, `libphonenumber-js`, `stdnum`, `validator`.
