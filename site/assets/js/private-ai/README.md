# Private AI bundle

Built output, not source: do not edit these files by hand. The page loads
these files only after a visitor chooses to download the model.

- `private-ai.min.js`: the rule-based detection and redaction of Insusty
  Privacy Coach with its on-device model runtime (GLiNER2 on onnxruntime-web),
  as one minified ES module for `../private-ai-worker.js`. It exports the
  detector's interface (`categories`, `addressCountries`,
  `defaultSettings()`, `configure(settings)`, `redact(text)`) with Private
  AI on, and `model`, `labels`, `modelHost` and `loadModel({ fetch, cache })`.
  The model weights are not here: `loadModel` downloads them from
  `modelHost` (https://huggingface.co/Insusty/on-device-models/resolve/02692cec7fa1f0c102a6e301acf05ae0da8eec21/),
  the extension's pinned Hugging Face folder, and checks each file against the
  hash the extension pins. The model is GLiNER2 PII, low memory, licensed Apache-2.0.
- onnxruntime-web's compiled WebAssembly and its loader, as published (MIT,
  listed in the notices):
  - `ort-wasm-simd-threaded.mjs`: 24738 bytes; SHA-256 `30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3`.
  - `ort-wasm-simd-threaded.wasm`: 14848852 bytes; SHA-256 `4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d`.
- `THIRD_PARTY_NOTICES.txt`: the licences of what the bundle includes.

## Provenance

- Source: the private repository `InsustyPromptCoach`, commit `7170212`.
- Built with: `node tools/build-detector.mjs <checkout> 7170212` (esbuild
  0.28.1, minified, no source map).
- Size: 1276078 bytes; SHA-256 `adbe5be94a66d0c5142aa0edafc1a9640c4357df64e8750b92bd500451f9c3a9`.
- Bundled packages: `@formatjs/fast-memoize`, `@formatjs/icu-messageformat-parser`, `@formatjs/icu-skeleton-parser`, `@huggingface/transformers`, `addressit`, `cog`, `fflate`, `ibantools`, `intl-messageformat`, `libphonenumber-js`, `onnxruntime-common`, `onnxruntime-web`, `stdnum`, `validator`.
