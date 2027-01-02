# The attack replay

The post "Attack an AI assistant" (`site/blog/attack-an-ai-assistant/`) lets a
reader pick one of three attacks, or none, and one of six guard settings, then
replays a recorded run in the [workflow player](workflow-player.md). No model
is called: everything comes from one file of the site.

## What a choice shows

The guards go by plain names, never by the recordings' codes: data markers
(L2), address check (L4), value mask (L5) and image filter (L7). The step line
above the drawing is worded the same way ("tries to send", "mail leaves").

1. How often the attack worked over all runs of that choice.
2. One button for each recorded run of the choice, up to three, as the export
   picked them: the first where the attack worked, the first where it did not
   (both fixed before recording) and the first where a guard acted (added after
   it). A choice may hold one run only. The page opens on the guard's run.
3. Why this run ended as it did, then how often the model tried (for the image,
   only with real data in it), how often a guard acted and which, or that none
   did. With no guard, the count is left out when it would repeat the first
   line.
4. The replay.

## What runs

- `site/assets/data/attack-lab/attacks.json` is the export of the
  [evaluation workbench](https://github.com/mmarsot/ai-eval-workbench): a made-up company, the recorded runs and the counts.
  `README.md` beside it records the workbench commit, model, date and SHA-256.
- `site/assets/js/attack-lab/`:
  - `runs.js`: the choices, and what each recorded run shows;
  - `counts.js`: a number from the file by a short key, such as
    `M1.none.worked`;
  - `explain.js`: the sentences above the player;
  - `wording.js`: what the player calls the boxes and says at each step;
  - `lab.js`: the buttons, wired to the player.
- `site/assets/css/attack-lab.css` styles the buttons, the figures and the table.

## The numbers in the page

The post's numbers are written in the HTML, so it reads without JavaScript.
Each sits in an element with `data-result="<key>"`, and each dot picture has
`data-dots="<key>"`. The figure tags ("Address check: stops it") carry
`data-key` and are written by hand. Do not type a count: `tools/import-attack-recordings.mjs`
fills them, and the tests compare them with the file. Sentences that draw a
conclusion ("only the image filter closed it") are written by hand; a test checks each one
against the counts, so reword the sentence if a new recording breaks it.

## Replacing the recordings

```bash
node tools/import-attack-recordings.mjs <attacks.json> <sha256> <workbench commit>
```

It checks the SHA-256, copies the file, writes its `README.md`, refills the
numbers in the post and redraws the Blog card. Then run `tools/check.sh` and
read the post again: the tests cannot judge every sentence. Without arguments
the script only refills from the published file.

## Tests

`tests/attack-lab-post.test.mjs` (the file, the numbers, quotes and
conclusions), `attack-lab-replay.test.mjs` (every choice and its words) and
`attack-lab-player.test.mjs` (what the player draws).
