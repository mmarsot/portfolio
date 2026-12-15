# tests

Tests of the published site, run by `tools/check.sh test` with Node's built-in
test runner. They read the pages in `site/` the way a browser would (through
`site-files.mjs`) and check behaviour a visitor relies on: links work under the
`/portfolio/` base path, nothing loads from another origin or sends anything
anywhere, every project page is listed on the home page, the try-it box hides
what its examples contain, the detector bundle is built output that matches
its provenance note, the workflow player plays every recorded path and shows
what the checkpoint held, hid and let leak, its company diagram draws every
message and its inspector compares a text before and after the checkpoint, and
its recorded runs are made-up data that match their provenance note.
