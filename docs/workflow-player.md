# The workflow player

`site/projects/insusty-privacy-coach/company-flow/` is a page that replays
recorded runs of an AI assistant working inside a made-up company. Its
centrepiece is an animated diagram of the company: each person and system
the run touches is a node, and each message travels along an arrow, every
send leaving the assistant through the privacy checkpoint. The visitor can
pause at any moment and click the message, a node or an arrow to inspect it.
The Insusty Privacy Coach page links to it.

It is a recorded replay only: no AI model is called, nothing is sent
anywhere, and the site owner pays for nothing. Running a task live, with the
visitor's own API key, a local Ollama model or an in-page model, is planned
for later pull requests.

## What the visitor sees

- **The diagram.** People and systems placed by kind: the customer and the
  hosted AI model outside the company's border; the mail gateway, the
  assistant, the checkpoint and the document stores inside; reviewers and
  other staff on the right. Arrows already used are solid, the current one is
  highlighted, and a receiver of a leak gets a red border.
- **The inspector.** For a message: its route, the checkpoint's note, and for
  a text leaving the checkpoint, what the assistant wrote beside what the
  receiver got, with the caught values and placeholders marked. Its
  _unguarded path_ says what the receiver would also have got without the
  checkpoint: the values the checkpoint hid, or a held reply sent as written.
  It is read from the same recording; the export has no separately recorded
  unguarded run. For a node: what it received and sent. For an arrow: every
  message that took it.
- **The controls, the record and the step list,** below the diagram: the two
  pickers (scenario and path), First, Back, Play or Pause, Next, Last and a
  step slider; what the checkpoint held, refused and hid in the whole run;
  and every step as a button.

The nodes, arrows and message are focusable: Tab reaches each, Enter or Space
opens it in the inspector, and opening one pauses the replay. With reduced
motion set, the message jumps instead of travelling. Without JavaScript the
player stays hidden and a note points to the project page's description of
the company checkpoint.

## What runs

- `site/assets/data/company-flow/bundle.json` is the static export of a
  private evaluation workbench: the synthetic company and one recorded run of
  every path of every scenario. What the checkpoint hid, held and let leak is
  precomputed in it; the player works nothing out itself. `README.md` beside
  it records the workbench commit, size and SHA-256.
- `site/assets/js/company-flow/` holds the player, written for this site:
  - `data.js` reads the export: scenarios and their runs, readable names for
    each place a run passes through, and each step's private values;
  - `diagram.js` lays out and draws the company diagram as SVG text;
  - `inspect.js` draws the inspector for a message, a node or an arrow;
  - `view.js` draws the announced step line, the run's record and the step
    list; `html.js` holds the escaping they all share, so every value from
    the export is shown as text;
  - `player.js` wires the pickers, the controls and the clicks, moves the
    message along its arrow, and loads the export as a JSON module, so the
    page loads only files of the site.
- `site/assets/css/company-flow.css`, `company-flow-step.css` and
  `company-flow-diagram.css` style it, with the theme colours of `site.css`.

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

From a checkout of the private evaluation workbench, with git and
[uv](https://docs.astral.sh/uv/) installed:

```sh
node tools/build-flow-export.mjs /path/to/workbench <commit sha>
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
to its last through the player's views and checks what the review path shows
as held and hidden, and that a recorded leak is shown as one.
`tests/company-flow-diagram.test.mjs` checks the diagram and the inspector:
every node placed inside the drawing without overlap, the current arrow
marked, and the before-and-after comparison with its unguarded path.
`tests/company-flow-page.test.mjs` checks the page: the Insusty page links to
it, the no-script note, that everything the page references is a file of the
site, and that replaying every recorded path with the network APIs stubbed to
throw opens no connection.
