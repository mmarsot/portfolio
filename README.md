# portfolio

Mathieu Marsot's portfolio: an about-me home page with Research, Blog and
Projects pages, served by GitHub Pages at
<https://mmarsot.github.io/portfolio/>.

It is a plain static site: hand-written HTML and CSS in `site/`, no build step,
no server, no tracking and nothing loaded from another origin unless a visitor
asks for it. The scripts are the Insusty page's try-it box, which runs the
extension's compiled detector in the visitor's browser (on request, it also
downloads the extension's on-device model from Hugging Face and runs it there),
the company workflow player, which replays recorded runs of an AI assistant
passing a privacy checkpoint, and the blog's 3D point-cloud explorer, layer
viewer and object viewers.
The first project page
presents Insusty Privacy Coach, a Chrome extension that redacts secrets and
personal details before they reach an AI chatbot.

## Run it locally

You need Node.js (version in `.nvmrc`) for the checks and Python 3 for the
preview server.

```sh
npm ci                  # install the pinned check tools
tools/serve.sh          # preview at http://localhost:8000/portfolio/
```

`tools/serve.sh` serves the site under `/portfolio/`, the same base path as
GitHub Pages, so a link that would break once deployed breaks locally too.

## Check it

```sh
tools/check.sh          # lint, then tests; must pass before a pull request
tools/check.sh lint     # formatting, HTML and accessibility rules, file lengths
tools/check.sh test     # the site tests (tests/README.md)
```

## Publish it

Merging to `main` publishes the site: the `Pages` workflow runs the same check,
then deploys `site/` to GitHub Pages. Pull requests run the check only.

## Learn more

Start at [docs/README.md](docs/README.md): how the site is built and deployed,
and how to add a project page.

## Third-party material

The renders in `site/assets/img/blog/scanobjectnn-renders/` and the point
bundles in `site/blog/point-cloud-classifier-part-2/bundles/objects/` are
derived from the ScanObjectNN dataset. They remain subject to that dataset's
terms of use and are not covered by any licence of this repository: see each
folder's NOTICE.md,
[for the renders](site/assets/img/blog/scanobjectnn-renders/NOTICE.md) and
[for the point bundles](site/blog/point-cloud-classifier-part-2/bundles/objects/NOTICE.md).
