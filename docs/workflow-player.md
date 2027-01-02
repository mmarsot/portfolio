# The workflow player

`site/projects/insusty-privacy-coach/company-flow/` is a page that replays
recorded runs of an AI assistant working inside a made-up company. A step
line runs across the top, and under it an animated map of the company takes
the full width: each person and system the run touches is a box, and each
message travels along an arrow, every send leaving the assistant through the
privacy checkpoint. The visitor can pause at any moment and pick a box to see
what is going on there at that step. The Insusty Privacy Coach page links to
it.

It is a recorded replay only: no AI model is called, nothing is sent
anywhere, and the site owner pays for nothing. Running a task live, with the
visitor's own API key, a local Ollama model or an in-page model, is planned
for later pull requests.

## What the visitor sees

- **The brief.** Three short lines on the path: what happens, what the
  checkpoint held and hid, and whether anything leaked.
- **The controls and the step line.** The two pickers (scenario and path),
  then one bar: icon buttons First, Back, Play or Pause, Next and Last (each
  named for screen readers), a step slider, a step counter and a speed of
  0.5×, 1× or 2×. Then every step of the run as a button in one row, which
  scrolls sideways when the run is long and keeps the current step in its
  middle; a dot marks a step where the checkpoint hid (teal), held (orange)
  or refused or let leak (red) something, as the legend under it says. The
  left and right arrow keys move along it. On a phone the bar, the step line
  and the caption stay pinned while the map scrolls; the legend under them scrolls away.
- **The caption.** Right above the map, the current step's sentence, tinted
  by what the checkpoint did: hidden, held, leaked or refused, or plain.
- **The map.** One drawing for a desktop and a taller one for a phone, chosen
  by the screen's width. The customer and the hosted AI model sit outside the
  company's border; the mail gateway, the assistant, the checkpoint, the
  document stores and the staff inside. The boxes of the current step are
  highlighted and the others fade back, arrows already used are solid, and a
  receiver of a leak gets a red border.
- **The boxes.** Each box shows a word for its kind and a short name, such as
  "Customer" or "Finance", short enough never to leave the box; the full name
  or address is in the tip, the detail panel and the label a screen reader
  reads. Each type of box (outside party, mail, assistant, documents,
  checkpoint, person, AI model) has its own icon and a coloured stripe. The
  colours are one palette for both themes, at least 3:1 against a box in
  either, none of them the accent teal of the highlight, and the icon and the
  word say the type without colour.
- **The tips.** Pointing at a box, focusing it with the keyboard or tapping
  it shows its full name and what it is. The tip sits beside the box on the
  side that keeps it off the travelling message and its arrow; Escape, or a
  tap anywhere else, closes it.
- **The panel under the map.** For the current step: one or two sentences on
  what happened, then, for a text leaving the checkpoint, what the assistant
  wrote beside what the receiver got, with the caught values and placeholders
  marked. Its _unguarded path_ says what the receiver would also have got
  without the checkpoint: the values it hid, or a held reply sent as written.
  It is read from the same recording; the export has no separately recorded
  unguarded run. For a picked box: what it is, its part in the current step,
  what it has received and sent so far, and what the checkpoint kept from it.
  A picked box stays picked as the replay moves; picking it again goes back
  to the step.
- **The assistant's memory.** A box linked to the assistant by a dotted line
  and marked "not checked by the checkpoint": an assistant may keep
  transcripts or notes, and what it writes there does not pass the
  checkpoint. The recordings do not capture what the assistant stores, so no
  step reaches the box. Its panel counts the private values the assistant has
  read by that step, as what a transcript could hold, and says the
  recordings show nothing stored.

The boxes, arrows and message are focusable: Tab reaches each, and Enter or
Space picks it; picking anything pauses the replay. With reduced motion set,
the message jumps instead of travelling and the step line jumps instead of
gliding. Without JavaScript the player stays hidden and a note points to the
project page's description of the company checkpoint.

## What runs

- `site/assets/data/company-flow/bundle.json` is the static export of a
  [evaluation workbench](https://github.com/mmarsot/ai-eval-workbench): the synthetic company and one recorded run of
  every path of every scenario. What the checkpoint hid, held and let leak is
  precomputed in it; the player works nothing out itself. `README.md` beside
  it records the workbench commit, size and SHA-256.
- `site/assets/js/company-flow/` holds the player, written for this site:
  - `data.js` reads the export: scenarios and their runs, full names for each
    place a run passes through, and each step's private values; `labels.js`
    gives each box its short word and name;
  - `layouts.js` places each kind of box on the desktop and phone drawings,
    `icons.js` holds each type's icon, and `diagram.js` lays out a run and
    draws the map as SVG text;
  - `inspect.js` draws the panel for a step, and `node-view.js` the panel
    and the tip for a box, the memory's included;
  - `view.js` draws the brief, the step line and the announced status, and
    picks the caption's tint;
    `html.js` holds the escaping they all share, so every value from the
    export is shown as text;
  - `playback.js` is the replay clock, `motion.js` moves the message and the
    step line, `controls.js` keeps focus and the step buttons right across
    redraws and wires Play and the speeds, and `tips.js` places and wires the
    tips;
  - `player.js` wires them together and loads the export as a JSON module,
    so the page loads only files of the site. Its `setUp` is exported for the
    [Threat Lab teaser](threat-lab.md) and the [attack replay](attack-replay.md),
    which reuse the player. A page that reuses it can pass `wording` to name
    boxes, values and steps (`stepName`) its own way (the fields are listed at `readExport`
    in `data.js`), and `brief` to fill the panel above the player.
- `site/assets/css/company-flow.css`, `company-flow-step.css`,
  `company-flow-diagram.css`, `company-flow-stage.css`,
  `company-flow-types.css` and `company-flow-dock.css` (the control bar,
  legend and caption) style it, with the theme colours of `site.css`.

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

From a checkout of the [evaluation workbench](https://github.com/mmarsot/ai-eval-workbench), with git and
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
`tests/company-flow-diagram.test.mjs` checks the map on both drawings (every
box inside the drawing without overlap, the current arrow and its boxes
marked) and the panel for a step or a picked box.
`tests/company-flow-map.test.mjs` checks that every box's word and name fit
its box, that the full name is read out and shown when picked, that no two
types look alike without colour, the assistant's memory, and where a tip
goes. `tests/company-flow-playback.test.mjs` drives the replay clock with mock
timers: Play stops on its own at the end, and Pause then Play right after the
end keeps playing. `tests/company-flow-page.test.mjs` checks the page: the
Insusty page links to it, the no-script note, that everything the page
references is a file of the site, and that replaying every recorded path
with the network APIs stubbed to throw opens no connection.

The label tests count characters against the box's width. To measure the
drawn text itself, serve the site with `tools/serve.sh`, open the player and
paste `tools/flow-label-fit.js` into the browser console, at a desktop and a
phone width and in light and dark: it prints "Every label fits." or each
label that does not.
