# The try-it box

The Insusty Privacy Coach page has a box where a visitor types or pastes text
and sees what the extension would hide before it reaches a chatbot. It runs
entirely in the visitor's browser: no server, no network request, no AI call.

## What runs

- `site/assets/js/try-it.js` is the page's script, written by hand. It reveals
  the box (the form is `hidden` in the markup, so without JavaScript a note
  shows instead), loads the detector on first use, and draws two views: the
  text with each finding highlighted and labelled, and the text with
  placeholders such as `[EMAIL]`, which is what the extension would send.
- `site/assets/js/detector/detector.min.js` is the extension's rule-based
  detection and redaction, compiled from the private `InsustyPromptCoach`
  repository with the extension's default settings. Private AI, the optional
  on-device model, is off by default and is not included, so names and other
  free-form details are not found here.
- The examples are `<template>` elements in the page; every value in them is
  made up or a documented test value.

## Refreshing the detector bundle

The bundle is built output committed to this repository: the private source,
its tests and source maps never are. To refresh it from a checkout of the
extension with its `node_modules` installed:

```sh
node tools/build-detector.mjs /path/to/InsustyPromptCoach <commit sha>
tools/check.sh
```

The script uses the checkout's own esbuild and writes three files to
`site/assets/js/detector/`: the minified bundle, `THIRD_PARTY_NOTICES.txt`
(the licences of every bundled package and of the Betterleaks secret rules,
linked from the page), and `README.md` with the source commit, build command,
size and SHA-256. The same checkout and commit give a byte-identical bundle.

CI only checks the committed files (`tests/detector-bundle.test.mjs`): the
bundle has no source map, source path or comment beyond its licence banner,
and matches the hash in its provenance note.
