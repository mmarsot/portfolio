# The reading layout of the reworked posts

Parts 1 to 3 of the point-cloud series ([blog-point-cloud-post.md](blog-point-cloud-post.md))
are the reworked posts, and "Model quantization" ([pages.md](pages.md#references-and-current-posts))
uses the same layout, as do "Compressing GLiNER" and the Insusty Privacy Coach project page. This page says what they share and how each opens.

## Layout, type and controls

Parts 1 to 3 and "Model quantization" use the reading layout (`<main class="reading">` and
`site/assets/css/post-reading.css`): lines of about 70 characters, the post's
picture first, no numbers or middle dots in titles and labels. In the series, the title is the
series' name, on one line on wide screens, with the part's own name on the line
below it (`.title-part`; a hidden comma keeps the whole title one phrase for
screen readers). On wide screens
the text is a centred column, figures, viewers and tables are wider than it on
both sides, and each short `.note` or `details.more` sits in the margin to its
right. An opened `details.more` floats as a card over the text (its detail is
one `.more-body`), so the section never grows. Keep those notes short text; `tests/post-reading.test.mjs` checks the
rules. No text in these posts is under 13px or set in capitals, and every
control (viewer buttons, sliders, menus, folds, checkbox labels) is at least
44px tall; `tests/post-reading-style.test.mjs` reads every stylesheet the posts
load to check it.

## Part 1's opening figure

Part 1 opens, right under its title and before any text, on one figure set on
the page itself (`site/assets/css/opening.css`): the explorer's synthetic chair
as a `<pc-view>` to drag (its zoom and reset buttons are hidden; the keyboard
still zooms and resets), the classifier, and the 15 class names in a
three-column grid with "chair" marked. Its bundle,
`site/blog/point-cloud-classifier-part-1/bundles/opening/chair.pcv`, and its
still, `opening-chair.svg`, come from `tools/blog-figures/opening-chair.mjs`
through `build.mjs`. The bundle's frames are a scan line passing down the
chair; `site/assets/js/opening-scan.js` plays them once on load and then lights
the answer, and does nothing for readers who ask for less motion, who see the
markup's last frame. `tests/opening.test.mjs` checks the figure, the frames and
the scan.

## Part 2's opening figure

Part 2 opens, under its title, on `opening-map.svg`: the test objects on the
fine-tuned network's map at stage 0, stage 2, stage 4 and the class scores, so
a reader sees the features progress through the network. One outlier, case 3
(the table taken for a desk), is ringed on every map; a line runs from its last
ring to a panel under the strip with its true label and the network's
prediction, and the page lays a second view of its scan from section 2 on the
frame the panel leaves (`site/assets/css/opening-map.css`, placed from
`VIEWER_FRAME`). Like every scan in the post, it has no caption credit: the
intro right under the figure states the dataset's terms. `tools/blog-figures/opening-map.mjs` draws
the figure from the published map bundle and the edge-case file, one path per
class so the file stays short; its table view gives each map's neighbour vote
and silhouette. `tests/opening-map.test.mjs` checks the layers, the table, that
the ring and the scan are the same object, and that the scan sits on its frame.

## The quantization post's opening figure

"Model quantization" opens, under its title, on `file-to-scale.svg`: the classifier's file before and
after, as two squares whose areas are their megabytes. Its title follows the series' pattern, with the
subtitle in `.title-part`. `site/assets/css/quantization.css` caps the width of its figures, drawn 380px
wide for phones, and styles the rounding explorer.
