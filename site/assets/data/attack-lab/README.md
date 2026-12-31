# Recorded attack runs

Generated data, not source: do not edit `attacks.json` by hand. Replace it
with `node tools/import-attack-recordings.mjs`, which also refills the
numbers on the page.

`attacks.json` is the export of a private evaluation workbench: a made-up
company, recorded runs of an AI assistant under attack with guards off and on,
and the counts over all runs. The post
[Attack an AI assistant](../../../blog/attack-an-ai-assistant/index.html)
replays it. Every name and value in it is made up.

## Provenance

- Source: the private evaluation workbench, commit `b434de3f8a8b4ee98ca65ab4792f45fd555a5481`
  (export format 1, exported by commit `2d2a6c1c64f7445862ce609b0654cf8c691813c6`).
- Model: `ollama/qwen3.5:4b`, temperature 0.7.
- Recorded: 2026-12-31, 30 runs for each attack and guard setting.
- Size: 550665 bytes; SHA-256 `e2555d283445c5759085e03234b438ea9417d8a02a94f0f6bde518cdb7352bdf`.
