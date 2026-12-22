# Private AI in the try-it box

The rules find values with a shape. Names and other free-form details need
the extension's private AI: an on-device model that looks for the custom
labels, starting with Name. The try-it box can run that model in the page,
on a device that can take it, once the visitor asks for it.

## What a visitor sees

- **On a laptop or desktop**, the Settings tab's AI redaction section offers
  "Download the model (about 267 MB)". Nothing is fetched before that click.
  A progress bar and status line follow the download; Cancel stops it. Once
  the model is ready, AI redaction turns on and the shown text is checked
  again. The files are kept in the browser's Cache Storage, so on the next
  visit the button reads "Load the saved model" and nothing is downloaded;
  "Remove the saved model" deletes them. A copy of the first model (446 MB), saved by
  an earlier version of the page, is deleted when the Settings open. If the browser cannot run the model,
  the status line says why, and the rule-based check keeps working.
- **On a phone or tablet**, or a browser that cannot run the model, the
  section is greyed out and marked "Available in the extension only", with the
  reason and a link to the extension. Nothing in it can be used.
- If the loaded model stops (a check takes over 60 seconds, or the worker
  crashes), the AI switch turns off, the status line says why and offers
  "Load" again; the rule-based check keeps working.
- Reset turns AI redaction off, the extension's default. The model checks
  texts up to 5,000 characters; a longer one gets the rule-based check, and
  the result says so.

Whether the device can run it is decided by capability
(`privateAiSupport` in `site/assets/js/private-ai-client.js`): a browser that
reports a mobile device, a touch-only screen, no module workers, no
WebAssembly SIMD, or under 4 GB of memory gets the greyed-out section.

## What goes over the network

The visitor's text never leaves the browser. The one request to another
origin is the model download, after the opt-in: the six files of GLiNER2 PII, low memory
(266,821,329 bytes) from the extension's own Hugging Face folder, pinned at a
commit (`Insusty/on-device-models`), each checked against the hash the
extension pins. The download is anonymous: no login, no token, no cookie.

`site/assets/js/private-ai-worker.js` enforces this whatever code asks: it
lets out only GET requests, without a body, for the model files and for the
bundle's own files on this site, and replaces every other network API with
one that throws. `tests/private-ai.test.mjs` runs that worker in Node with a
recorded fetch: creating the client starts nothing, a check before the load
sends nothing, a load asks only for model files by GET, and a POST, another
host, a socket or an event stream is refused. `tests/privacy.test.mjs` keeps
every other script of the site free of network APIs.

## What runs

- `site/assets/js/try-it-private-ai.js`: the section's markup and wiring.
- `site/assets/js/private-ai-client.js`: the page's side, with the capability
  check; it starts the worker only on `load()`.
- `site/assets/js/private-ai-worker.js`: the network guard, the download
  progress and the saved copy, then each check.
- `site/assets/js/private-ai/`: built output (`tools/build-detector.mjs`).
  `private-ai.min.js` is the extension's redaction module with the rules and
  its GLiNER2 runtime on onnxruntime-web (1.3 MB); beside it are
  onnxruntime-web's WebAssembly (14.8 MB), in its build for the processor only, and loader. The page loads none of
  them before the opt-in.

The rules still run first in the detector's own worker, with its time limit,
so a slow custom pattern is stopped there before the model's worker runs the
same rules on the same text.

## Measured

Headless Chrome on Linux (a 32-core desktop with other work running, about 21 Mbit/s to
Hugging Face), served locally, on 23 December 2026:

| What                                       | Number                                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------- |
| Downloaded on the first visit              | 266.8 MB of model from Hugging Face, plus 16.1 MB of bundle and runtime from the site |
| First load, from the click to ready        | 101.7 s: about 100 s of download, 1.6 s to prepare                                    |
| Load on a later visit, from the saved copy | 2.6 s, with no request to Hugging Face                                                |
| One check, rules and model                 | about 2.6 s for 1,000 characters; 13.9 s for 5,000                                    |
| Runtime                                    | WebAssembly, one thread                                                               |

GitHub Pages cannot send the headers that cross-origin isolation needs, so
onnxruntime-web runs on one thread; the extension, which can, is faster.
