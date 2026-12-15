# tests

Tests of the published site, run by `tools/check.sh test` with Node's built-in
test runner. They read the pages in `site/` the way a browser would (through
`site-files.mjs`) and check behaviour a visitor relies on: links work under the
`/portfolio/` base path, nothing loads from another origin, and every project
page is listed on the home page.
