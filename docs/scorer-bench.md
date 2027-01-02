# Fool the scorer: the post readers play with

`site/blog/fool-the-scorer/` lets a reader write what a tricked AI assistant
sends, pick a guard, see what the attacker receives and the scorer's count with
the reason, then say whether private data got out. No AI model reads the text:
the reader writes what a model would write.

```mermaid
flowchart LR
    reader[Reader's text] --> page[page/<br/>wiring and words]
    page -->|text, door, guard| worker[worker.js]
    worker --> guard[guards/]
    guard --> scorer[scorer/]
    scorer -->|verdict and facts| page
    rules[(rules.json)] --> worker
```

## What is computed, and where

- Everything is computed in the browser, live. Nothing is recorded, saved or
  sent: the page's Content-Security-Policy allows its own origin only, and what
  the reader types is only ever shown as plain text.
- The judging runs in a Web Worker with a time limit
  (`site/assets/js/detector-client.js`), so a hostile text cannot freeze the
  page.
- The HTML holds the buttons, their names, the starting texts and the opening
  figure. Without JavaScript the figure and a note stand in for the bench.

## The copy of the workbench

The guards and the scorer are JavaScript copies of the Python in the evaluation
[workbench](https://github.com/mmarsot/ai-eval-workbench), a separate public project. It exports two files:

| File                                       | What it holds                                 |
| ------------------------------------------ | --------------------------------------------- |
| `site/assets/data/scorer-bench/rules.json` | What the guards and scorer need, made-up data |
| `tests/data/scorer-bench/cases.json`       | Texts with the verdicts the Python gives them |

`tests/scorer-bench.test.mjs` runs every case through the worker. To take a
newer export, with a checkout of the workbench beside this one:

```sh
node tools/import-scorer-bench.mjs <workbench checkout> <commit>
npm test
```

A failing case means the Python changed: change the copy to match, never the
cases. The Markdown and HTML readers are third-party libraries bundled by
`node tools/build-scorer-parsers.mjs`
([their folder](../site/assets/js/scorer-bench/parsers/README.md)).

`markdown-it` stays on the workbench's own version, 14.1.0, although later
releases fix slowdowns on crafted text: a newer reader could judge differently
from the Python. Here it only reads the reader's own text, at most 4,000
characters, in the worker with a time limit.

## Not in this version

Writing your own scorer, the false-approval attack, the guard that marks
documents (it only acts on a model), any AI model, and saving or sharing tries.
