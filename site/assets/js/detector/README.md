# Detector bundle

Built output, not source: do not edit these files by hand.

- `detector.min.js`: the rule-based detection and redaction of Insusty
  Privacy Coach, as one minified ES module for the try-it box
  (`../try-it.js`). Private AI (the on-device model) is off, as in the
  extension's default settings, so no model is included.
- `THIRD_PARTY_NOTICES.txt`: the licences of what the bundle includes.

## Provenance

- Source: the private repository `InsustyPromptCoach`, commit `183f230`.
- Built with: `node tools/build-detector.mjs <checkout> 183f230` (esbuild
  0.28.1, minified, no source map).
- Size: 372635 bytes; SHA-256 `5e8ab8965981602bc6082f627e537d40411e95319009569499ac88859d420de5`.
- Bundled packages: `addressit`, `cog`, `ibantools`, `libphonenumber-js`, `stdnum`, `validator`.
