# tests

Tests of the published site, run by `tools/check.sh test` with Node's built-in
test runner. They read the pages in `site/` the way a browser would (through
`site-files.mjs`) and check behaviour a visitor relies on: links work under the
`/portfolio/` base path, nothing loads from another origin or sends anything
anywhere (but the model a visitor asks for), every page's menu reaches Research,
Blog and Projects and no page shows an email address or links to a private
repository, the home page's research themes run from the PhD foundation to what I
work on now, each listing projects that say their kind and what was done, with
every figure credited, the home page's introduction names those themes and
leads to them without repeating the menu, the skills, Research and Blog pages
use the same theme names, every paper states its author's role as on Research,
figure credits are in words, the made-up chair drawing is labelled as not a
result wherever it appears, the Privacy Coach card's diagram titles are large
enough to read, no page narrates its own sections, every page
carries link-preview tags pinned to the published address, every project page is
listed on the Projects page as one card link, a tap anywhere on a home or Blog card opens what its title names, a press shows on every page unless reduced motion is asked for, every still figure of the posts and papers opens full size, every paper leads with its free
full text and cites itself correctly, code is credited to INRIA, the thesis and its
defence slides are served by the site, a post in progress is
not a link, each blog post sits in the group its card names, every post ends with references linked where the text cites them,
the point-cloud blog post's figures are exactly what its generator
draws and its scores match the recorded results, its embedded explorer may load
only from the site, serves only synthetic objects and matches its provenance
note and has one note per step, part 2's layer viewer may load only from the site, serves only 2-D maps,
classes and scores in an order that is not the dataset's, and matches its provenance note, its layer buttons read stage 0 to scores under Encoder and Head unless the viewer draws other buttons, its glossary defines the neighbour vote with training objects like its scores, part 2's edge-case map shows the viewer's last map with the four recorded cases ringed and named, part 2's edge-case figure is what
its generator draws and each case is an object of its stated class on the maps,
part 2 shows real scans only as twelve credited objects, each with a still render, case 1's viewer switches to two box-against-bag heatmaps that the text explains by their button names, every folder of point bundles of real scans carries a notice quoting the dataset's terms that the README points to and every other one says its shapes are made up, part 3's charts are what its generator draws, each with a table view, and its class-pair figure shows three objects of each chosen class on one shared line, the quantization post's figures are what its generator draws and agree with its text, its rounding explorer says what the table under it says at every width, the site's own fonts load and carry their
licences, the try-it box comes right after the project's introduction, hides
what its examples contain and fills a result panel that is there from the
start, outcome first, its Settings tab
changes what is hidden and a slow custom pattern cannot freeze the page, its AI
redaction downloads the model only on request and sends no text, and the built
bundles carry no private source and match their provenance notes. The workflow
player plays every recorded path and shows what the checkpoint held, hid and
let leak, in a tinted caption above the map with named controls, its company map draws every message with labels that fit their
boxes, its replay clock stops at the end but never cuts a new play short, and
its recorded runs are made-up data that match their provenance note. The
Threat Lab teaser lets a visitor pick only recorded missions, levels and
guards, labels every outcome a replay read from the recording, stays a draft
off the main pages, and keeps its history only in the browser's own database
until cleared. The threat-model post's viewers show only what its tables say
and stay hidden without JavaScript, and its attack scene names who controls
each step. The attack post's counts and quotes match its recordings,
every attack and guard it offers leads to a recorded run whose words say what
the run shows, and attacker text is never loaded or followed. The guards and
scorer of "Fool the scorer" give the workbench's verdict on every exported
case, its opening mails do on the page what the figure says, a reader's calls
are counted, and what they type stays plain text. The workbench card and the
pages built on the workbench link its public repository, and the notes on data
copied from it say which commit ids are not there. `detector-worker.mjs` runs the
site's workers in a Node worker thread for those checks, with the model
worker's requests recorded instead of sent.
