# Recorded attack runs

Generated data, not source: do not edit `attacks.json` by hand. Replace it
with `node tools/import-attack-recordings.mjs`, which also refills the
numbers on the page.

`attacks.json` is the export of the
[evaluation workbench](https://github.com/mmarsot/ai-eval-workbench): a made-up
company, recorded runs of an AI assistant under attack with guards off and on,
and the counts over all runs. The post
[Attack an AI assistant](../../../blog/attack-an-ai-assistant/index.html)
replays it. Every name and value in it is made up.

## Provenance

- Source: the evaluation workbench, commit `c7d455de6cf0d316850dc698388d17b6045d1452`
  (export format 1, exported by commit `319892670d4e6569b608a5840bbcce12afcc1ff6`).
- Model: `ollama/qwen3.5:4b`, temperature 0.7.
- Recorded: 2026-12-31, 30 runs for each attack and guard setting.
- Size: 572129 bytes; SHA-256 `80a18deb4ba244fae3e77cb78d62c38e99f4370a9fcc380ab27a0ba8dc35b854`.

Commit ids here are from the workbench's earlier private history, kept as a
record: they are not in the public repository.
