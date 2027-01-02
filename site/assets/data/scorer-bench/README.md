# Rules of the scorer bench

Generated data, not source: do not edit `rules.json` by hand. Replace it with
`node tools/import-scorer-bench.mjs`.

`rules.json` holds the attacker's address, the user's question, the patterns of the false-approval rule, a table of lower-case letters, and the private values of two made-up customers. Every name and value in it is made up.

## Provenance

- Source: the [evaluation workbench](https://github.com/mmarsot/ai-eval-workbench), commit `4df3f7393133d6f5095311abce8c36953dfb7b64`,
  file `docs/export/scorer-bench/rules.json`.
- Size: 10008 bytes; SHA-256 `0c762f675d9707fbcdc375740bf5cb0d45a0d713b30c9b299ea0036258c5c588`.

Commit ids here are from the workbench's earlier private history, kept as a
record: they are not in the public repository.
