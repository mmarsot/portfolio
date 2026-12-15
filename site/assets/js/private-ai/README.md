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
  `modelHost` (https://huggingface.co/Insusty/on-device-models/resolve/c9816269c83d241b335e5ecb4170419ebc2bd4a0/),
  the extension's pinned Hugging Face folder, and checks each file against the
  hash the extension pins. The model is GLiNER2 PII, licensed Apache-2.0.
- onnxruntime-web's compiled WebAssembly and its loader, as published (MIT,
  listed in the notices):
  - `ort-wasm-simd-threaded.jsep.mjs`: 44484 bytes; SHA-256 `08fb86ec433c78bfb032c5d84a68b8e8e5a8d81268fa39e24314179a5767a5b9`.
  - `ort-wasm-simd-threaded.jsep.wasm`: 21596019 bytes; SHA-256 `c46655e8a94afc45338d4cb2b840475f88e5012d524509916e505079c00bfa39`.
- `THIRD_PARTY_NOTICES.txt`: the licences of what the bundle includes.

## Provenance

- Source: the private repository `InsustyPromptCoach`, commit `183f230`.
- Built with: `node tools/build-detector.mjs <checkout> 183f230` (esbuild
  0.28.1, minified, no source map).
- Size: 1591716 bytes; SHA-256 `2e972c794570ca998b28df8a411e12aa80553549a27a0071e45aa0d68681ecfe`.
- Bundled packages: `@formatjs/fast-memoize`, `@formatjs/icu-messageformat-parser`, `@formatjs/icu-skeleton-parser`, `@huggingface/transformers`, `onnxruntime-common`, `addressit`, `cog`, `fflate`, `ibantools`, `intl-messageformat`, `libphonenumber-js`, `onnxruntime-web`, `stdnum`, `validator`.
