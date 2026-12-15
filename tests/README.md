# tests

Tests of the published site, run by `tools/check.sh test` with Node's built-in
test runner. They read the pages in `site/` the way a browser would (through
`site-files.mjs`) and check behaviour a visitor relies on: links work under the
`/portfolio/` base path, nothing loads from another origin or sends anything
anywhere, every project page is listed on the home page, the try-it box hides
what its examples contain, its Settings tab changes what is hidden and a slow
custom pattern cannot freeze the page, its AI redaction controls cannot be
used, and the detector bundle is built output
that matches its provenance note. `detector-worker.mjs` runs the site's
detector worker in a Node worker thread for those checks.
