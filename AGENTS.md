# Agent guide

A static portfolio site served by GitHub Pages at
<https://mmarsot.github.io/portfolio/>. Pages are hand-written HTML and CSS in
`site/`; there is no build step and no server.

## Check before every pull request

Run `tools/check.sh` (lint, then tests) and make it pass. `tools/check.sh lint`
and `tools/check.sh test` run one half. Preview with `tools/serve.sh`.

## Stack

- Plain HTML and CSS own the site; add JavaScript only for a feature that
  needs it, as a file in `site/assets/`, never inline.
- `html-validate` owns HTML validity and accessibility rules; `prettier` owns
  formatting; `node:test` with `node-html-parser` owns the site tests. Do not
  hand-roll a parser or a formatter.
- GitHub Actions (`.github/workflows/pages.yml`) owns deploys: check on pull
  requests, deploy on push to `main`.

## Code style

- Short files: about 200 lines, `tools/check.sh` fails above 300. A blog post
  page is the exception: it only warns above 400.
- Explicit names; comments say why a block exists.
- Every link and asset path is relative, so the site works under `/portfolio/`.
  The one exception is the link-preview tags `og:url` and `og:image`, which
  preview services need absolute; `tests/previews.test.mjs` pins them to
  `https://mmarsot.github.io/portfolio/` (`docs/architecture.md`).
- Nothing loads from another origin: no CDNs, web fonts or analytics. The one
  exception is the try-it box's model download, which a visitor must choose:
  `site/assets/js/private-ai-worker.js` may fetch only the model files from
  their pinned Hugging Face folder (`docs/try-it-private-ai.md`).
- Light and dark themes come from the CSS variables in `site/assets/css/site.css`.
- No secrets, no paid AI calls, and no code from the private Insusty projects.

## Tests

Every rule or behaviour has a test, written with the change. Test behaviour
through the published pages, never implementation details, and give each test
a comment that states the visitor-facing behaviour it protects. A test that
only restates the markup or a constant is not useful.

## Reading code

Find before you read: `git grep -n`, then the folder's `README.md`. Read files
in pages of limited lines; read a whole file only when you will edit it. Send
long command output to a log file and print only the tail or the errors.

## Docs

Human docs live in `docs/`, starting at `docs/README.md`. A pull request
updates the docs it made wrong.

## Skills

| Skill | Area |
| ----- | ---- |
