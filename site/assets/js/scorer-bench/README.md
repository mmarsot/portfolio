# The judge and bench of "Fool the scorer"

The post [Fool the scorer](../../../blog/fool-the-scorer/index.html) runs two
guards on a mail, one on an answer, and a leak scorer, all in the reader's
browser. The guards and the scorer are a JavaScript copy of a workbench's
Python; the comment at the top of each file says which part it copies.

| Path        | What it does                                                   |
| ----------- | -------------------------------------------------------------- |
| `bench.js`  | One try: the text through the chosen guard, then the scorer    |
| `worker.js` | Runs `bench.js` off the page's main thread                     |
| `guards/`   | Address check, value mask, image filter                        |
| `scorer/`   | Private values found, pictures the screen loads, approvals     |
| `python/`   | The Python behaviours the copy needs: words, case, URLs        |
| `parsers/`  | Bundled Markdown and HTML readers (its README: how to rebuild) |
| `page/`     | The post's script: wiring, the words shown, the reader's calls |

The rules it reads are in
[`../../data/scorer-bench/`](../../data/scorer-bench/README.md). How the parts
fit and how to update them: [`docs/scorer-bench.md`](../../../../docs/scorer-bench.md).
