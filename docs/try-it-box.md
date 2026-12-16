# The try-it box

The Insusty Privacy Coach page has a box where a visitor types or pastes text
and sees what the extension would hide before it reaches a chatbot. It runs
entirely in the visitor's browser: no server, and the text is never sent
anywhere. By default it runs the rules only and fetches nothing from another
origin. A visitor on a laptop or desktop can choose to download the
extension's on-device model and turn on AI redaction: see
[Private AI in the try-it box](try-it-private-ai.md).

## What runs

- `site/assets/js/try-it.js` is the page's script, written by hand. It reveals
  the box (the tabs and panels are `hidden` in the markup, so without
  JavaScript a note shows instead), wires the Check text and Settings tabs,
  and checks the text on the button or on Ctrl+Enter (Cmd+Enter on a Mac).
- `site/assets/js/try-it-result.js` draws the result panel beside the form
  (under it on a narrow screen). The panel is in the box from the start, at a
  fixed size, like the output side of a translation page: a note in each view
  says what will show there, a check only replaces what is inside, and long
  results scroll inside their views, so pressing Check never moves or resizes
  the page. It shows the outcome first (a status line read out to screen
  readers and one chip per kind of finding), then the text with placeholders
  such as `[EMAIL]`, which is what the extension would send, then the text
  with each finding highlighted and labelled. While a check runs the button
  shows a spinner and "Checking…", and the views shimmer in place; with
  reduced motion set, nothing moves.
- `site/assets/js/detector-worker.js` runs the detector in a Web Worker, and
  `site/assets/js/detector-client.js` is the page's side of it. The worker
  starts on first use, so visitors who never try the box download nothing.
- `site/assets/js/try-it-settings-markup.js` lays out the Settings tab the
  way the extension's own settings are: titled sections (Redaction, Custom
  API-key patterns, AI redaction), each a rounded panel of cards, with a "?"
  that shows the extension's help beside a setting whose name needs it. It
  lists what the worker reports the detector supports: the nine detection
  categories, numbered placeholders (`[EMAIL_1]` instead of `[EMAIL]`) and the
  address countries. The layout is written for this site, in its own theme
  colours (`site/assets/css/try-it-settings.css`); only the names and help
  texts are the extension's English ones.
- `site/assets/js/try-it-settings.js` wires the tab: it starts at the
  detector's defaults, adds and removes custom API-key patterns, and re-checks
  the shown text after each change. Settings live in the page only; a reload
  restores the defaults.
- `site/assets/js/try-it-private-ai.js` builds and wires the AI redaction
  section ([Private AI in the try-it box](try-it-private-ai.md)).
- `site/assets/js/detector/detector.min.js` is the extension's rule-based
  detection and redaction, compiled from the private `InsustyPromptCoach`
  repository. It exports `categories`, `addressCountries`,
  `defaultSettings()` (the extension's defaults), `configure(settings)` and
  `redact(text)`; the worker applies the panel's settings before every check.
  Private AI, the optional on-device model, is not included: it is in a
  separate bundle the page loads only after the visitor opts in.
- The examples are in `site/assets/js/try-it-examples.js`; every value in them is
  made up or a documented test value.

## Custom patterns cannot freeze the page

A custom pattern is a visitor's regular expression, and some, such as
`(a+)+$`, backtrack for minutes on the wrong text. Two guards:

- The panel compiles each pattern (`new RegExp`, in a `try`) before adding it,
  and shows the browser's reason under the field when it does not compile.
  Compiling never runs the pattern, so it is always quick.
- Detection never runs on the page's main thread. Each check has a time limit
  (3 seconds; a 240 KB text takes well under 1); past it the client
  terminates the worker, which stops even a regular expression mid-match,
  says a custom pattern is probably too slow, and starts a new worker for the
  next check. A worker was chosen over capping the input length because a
  cap does not bound a pattern that is exponential on a short text.

## Refreshing the bundles

Both bundles, the detector and the private AI one, are built output
committed to this repository: the private source, its tests and source maps
never are. To refresh them from a checkout of the extension with its
`node_modules` installed:

```sh
node tools/build-detector.mjs /path/to/InsustyPromptCoach <commit sha>
tools/check.sh
```

The script uses the checkout's own esbuild, with the entries in
`tools/detector-entries.mjs`, and writes `site/assets/js/detector/` and
`site/assets/js/private-ai/`: each minified bundle, its
`THIRD_PARTY_NOTICES.txt` (the licences of every bundled package and of the
Betterleaks secret rules, linked from the page), and a `README.md` with the
source commit, build command, size and SHA-256. The private AI folder also
holds onnxruntime-web's published WebAssembly and loader. The same checkout
and commit give byte-identical bundles.

CI only checks the committed files (`tests/detector-bundle.test.mjs`): each
bundle has no source map, source path or comment beyond its licence banner,
exposes only its documented interface and matches the hashes in its
provenance note; no TypeScript source or map file is committed; and the rules
bundle applies no settings until configured.
`tests/try-it-settings.test.mjs` drives the worker through the page's client,
in a Node worker thread, to check each setting and the time limit.
`tests/try-it-settings-panel.test.mjs` parses the Settings tab's markup to
check that every supported setting has a named control, that AI redaction
offers only the explicit download where it can run and no usable control
elsewhere, and that every "?" points at its help.
