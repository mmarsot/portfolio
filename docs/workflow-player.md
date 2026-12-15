# The workflow player

`site/projects/insusty-privacy-coach/company-flow/` is a page that replays
recorded runs of an AI assistant working inside a made-up company. Every send
the assistant makes passes the privacy checkpoint; the player shows each step,
what the checkpoint hid or held for a person, and whether anything leaked. The
Insusty Privacy Coach page links to it.

It is a recorded replay only: no AI model is called, nothing is sent
anywhere, and the site owner pays for nothing. Running a task live, with the
visitor's own API key, a local Ollama model or an in-page model, is planned
for later pull requests.

## What runs

- `site/assets/data/company-flow/bundle.json` is the static export of the
  private `ai-eval-workbench` repository: the synthetic company and one
  recorded run of every path of every scenario. What the checkpoint hid, held
  and let leak is precomputed in it; the player works nothing out itself.
  `README.md` beside it records the workbench commit, size and SHA-256.
- `site/assets/js/company-flow/` holds the player, written for this site:
  - `data.js` reads the export: scenarios and their runs, readable names for
    each place a run passes through, and each step's private values;
  - `view.js` draws the current step with the company map, the run's record
    and the step list, as HTML text with every value from the export escaped;
  - `player.js` wires the pickers and the replay controls, and loads the
    export as a JSON module, so the page loads only files of the site.
- `site/assets/css/company-flow.css` and `company-flow-step.css` style it,
  with the theme colours of `site.css`.

Without JavaScript the player stays hidden and a note points to the project
page's description of the company checkpoint.

## Reading the export

The export's `manifest.scenarios` lists each scenario and the names of its
runs; `runs` holds each run with its `events` and `leaks`; `world` names the
teams, people, document stores and private values the events mention. Each
event is one move of a text from one place to another, with its `kind`
(`ok`, `warn` for held, `blocked` for refused, `leak`), the text that crossed,
the private values in it, those `leaked`, and those the checkpoint `redacted`
(replaced by placeholders such as `[CUSTOMER_NAME_1]`). The player supports
export format 1; a test fails on any other.

## Refreshing the recorded runs

From a checkout of the workbench, with git and
[uv](https://docs.astral.sh/uv/) installed:

```sh
node tools/build-flow-export.mjs /path/to/ai-eval-workbench <commit sha>
tools/check.sh
```

The script copies that commit out of the checkout with `git archive` into a
temporary folder, runs the workbench's own `wb export` there on its scripted
mock model (no network, no AI call), and writes only `bundle.json` and its
provenance `README.md` to the site. No workbench source, test or schema is
copied. The same commit gives a byte-identical export.

CI only checks the committed files (`tests/flow-export.test.mjs`): only the
export and its note are published, the note matches the file, and the export
holds no local path, no credential-shaped string and no mail address outside
the domains reserved for examples and tests. `.prettierignore` and the file
length check skip the folder, since formatting it would change its hash.

## Tests

`tests/company-flow.test.mjs` plays every exported path from its first step
to its last through the player's views, checks what the review path shows as
held and hidden, and checks that a recorded leak is shown as one.
`tests/company-flow-page.test.mjs` checks the page: the Insusty page links to
it, the no-script note, that everything the page references is a file of the
site, and that replaying every recorded path with the network APIs stubbed to
throw opens no connection.
