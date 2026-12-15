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
- Size: 373361 bytes; SHA-256 `b4e3a09ca0733d45e8276c8d500b227d8b38cb09de5fe79440c7a5585903add0`.
- Bundled packages: `addressit`, `cog`, `ibantools`, `libphonenumber-js`, `stdnum`, `validator`.
