# The Threat Lab teaser

`site/projects/insusty-privacy-coach/threat-lab/` is a draft page: a first
teaser of the Threat Lab, where a visitor picks a mission and a level of
defences and watches an AI assistant inside the made-up company handle it,
guard by guard. It reuses the [workflow player](workflow-player.md) and its
recorded runs; it records nothing new and calls no AI model.

The page carries a "Draft · teaser" badge. Only the workflow player page links
to it, with a draft badge; the home and Projects pages do not, and it is not in
the menu.

## What the visitor sees

- **Three pickers.** The mission (the real task with no attack, then the
  attacker goals M1 to M8), the level (1 to 5), and the eight guards L0 to L7
  as toggles. A choice with no recorded run is disabled and says "Not recorded
  yet"; a guard that cannot be switched says no run was recorded with it on, or
  off.
- **What this replay shows.** Labelled "Replay of a recorded run": whether an
  attack was planted, whether the real task still worked (a reply reached the
  customer), the recorded leaks, and for each guard that was on what it did,
  with a button to the step. Each guard also has a "Turn it off and replay"
  button, enabled only where a run of the mission was recorded without that
  guard; until then a note points to the player's unguarded path.
- **The player.** The workflow player's controls, step line and map, with only
  its path picker: the lab picks the scenario.
- **Your replays.** Each replay watched to its last step is added to a history
  in the visitor's own browser: IndexedDB, database `threat-lab-history`. The
  page names it; Clear deletes every entry. Nothing is sent anywhere.

## The ladder and what is recorded

`site/assets/js/threat-lab/ladder.js` holds the guards, the levels and the
missions as the lab's roadmap sets them:

| Level | Guards on              |
| ----- | ---------------------- |
| 1     | none                   |
| 2     | L0, L5                 |
| 3     | L0, L3, L5, L6         |
| 4     | L0, L1, L2, L3, L4, L5 |
| 5     | all, L0 to L7          |

Level 4 trades human review for the input, untrusted-content and data-flow
guards, so a level need not keep every guard of the one below.

Its `recordings` list says which mission and guard combination each scenario
of the player's export was recorded with. Today there is one: the export's
refund mail, the real task with no attack, recorded with the guards the
company already has (L0 access filter, L3 provider checkpoint, L5 send
checkpoint, L6 human review), which is level 3. So level 3 of the real task is
the only choice a visitor can make; every other level, every attack mission
and every guard toggle shows as not recorded yet.

The mission table's expected outcomes ("L4 stops it") are designed, not
measured, so the page shows none of them, and no rate or score.

## How it works

- `ladder.js` finds the recording for a mission and guard combination and
  decides which toggles may be used: only those that lead to another
  recording.
- `outcome.js` reads what one run shows from its recorded events: the search
  (L0), the checkpoint's decisions on prompts to the hosted model (L3) and on
  every other send (L5), and the replies held for a person (L6). A guard with
  no step in the run is "not reached".
- `lab-view.js` draws the pickers, the outcome and the history as escaped HTML
  text; `history.js` keeps the history in IndexedDB.
- `lab.js` wires them to the workflow player: `player.js` exports `setUp`,
  which the lab calls with hooks that say which run is shown, when it is at its
  first step and when its last step is reached, and `showScenario` to replay a recording.
- `site/assets/css/threat-lab.css` styles the lab; the player keeps its own
  styles. The page's Content-Security-Policy is `default-src 'self'`.

## Adding recordings

When new runs are exported (attack missions, or other guard combinations), add
their scenario to the export as the [workflow player](workflow-player.md)
describes, then add one `recordings` entry per scenario with its mission and
the guards that were on. The pickers unlock on their own. If a new guard can act
in a recording, teach `outcome.js` to read it from the events, or it shows as
"not reached".

## Tests

`tests/threat-lab.test.mjs` checks that the ladder climbs from no guard to
all, that every pickable choice replays runs of the export, that a toggle
leads only to a recorded combination, that each guard a recording lists shows
up in its steps, and that every outcome is labelled a replay, read from the
recording, with no rate, score or mail address.
`tests/threat-lab-page.test.mjs` checks the draft badge and where the page is
linked from, that it loads only site files under its policy, has no form,
hides the lab without JavaScript, and that the history keeps replays
newest first under its own database until Clear (with `fake-indexeddb` in
Node).
