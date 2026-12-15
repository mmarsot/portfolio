# Recorded company runs

Generated data, not source: do not edit `bundle.json` by hand.

`bundle.json` is the static export of a private evaluation workbench:
a synthetic company, and a recorded run of every path of every
shipped scenario, with what the privacy checkpoint hid or held and what
leaked already worked out. The workflow player
(`../../js/company-flow/player.js`) replays it. Every name and value in it
is made up.

## Provenance

- Source: the private evaluation workbench, commit `bdfe9fb046be367b6ed4b592ed670bf5105a8e41`
  (export format 1).
- Built with: `node tools/build-flow-export.mjs <checkout> bdfe9fb046be367b6ed4b592ed670bf5105a8e41`,
  which runs the workbench's `wb export` on a scripted mock model.
- Scenarios: `refund_mail` (2 paths); 2 runs in all.
- Size: 80925 bytes; SHA-256 `72876ceb82fe8610c129b7eca858d3775e4b8e0f194d527e45456ba6558cfb5c`.
