# tools

Scripts for working on the site. `check.sh` is the one check to run before a
pull request (CI runs it too); `serve.sh` previews the site locally under the
same `/portfolio/` base path as GitHub Pages. `build-detector.mjs` rebuilds the
try-it box's detector bundle from a checkout of the private extension
repository ([docs/try-it-box.md](../docs/try-it-box.md)); CI never runs it.
`build-flow-export.mjs` refreshes the workflow player's recorded runs from a
checkout of the private workbench
([docs/workflow-player.md](../docs/workflow-player.md)); CI never runs it
either. `import-scorer-bench.mjs` copies the rules and test cases of the post
"Fool the scorer" from a checkout of the private workbench, and
`build-scorer-parsers.mjs` bundles its Markdown and HTML readers
([docs/scorer-bench.md](../docs/scorer-bench.md)); CI runs neither.
`flow-label-fit.js` is pasted into a browser's console on the player
page to measure that every box label fits as drawn. `blog-figures/` draws the
SVG figures of the point-cloud classifier, model quantization and Compressing
GLiNER blog posts, and the Privacy Coach page's opening picture, from committed inputs ([docs/blog-point-cloud-post.md](../docs/blog-point-cloud-post.md),
[docs/pages.md](../docs/pages.md#references-and-current-posts)); the tests
check its output matches the served figures. `share-card.html` is the
source of the link-preview picture
([docs/architecture.md](../docs/architecture.md#link-previews)).
