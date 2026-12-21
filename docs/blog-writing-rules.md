# Writing rules for blog posts

The rules the captain set while reviewing parts 1 and 2 of the point-cloud
series (December 2026). Follow them for every new or reworked post. Where a
rule names a part, that part is the example to copy. The layout itself (column,
margin notes, type sizes) is in [blog-reading-layout.md](blog-reading-layout.md);
the content rules every page shares are in [pages.md](pages.md#content-rules).

## Voice

- Write "we", never "I": it reads warmer.
- Get straight to the point. Each section opens on its conclusion in a sentence
  or two; the depth sits in a fold or a hover for readers who want it.
- Give the insight, not a reading of the figure: readers can read the figure.
  Write "after stage 3 most neighbours are of the wrong class", not a list of
  the values it shows.
- Be short. Long prose bores; compress it, but never at the cost of an error.
- Do not state the obvious or the unused: how to read a confusion matrix, how
  to drag a viewer ("drag the chair", "drag any of the three"), or a finding
  nothing later in the post uses. If nothing uses it, delete it.
- Say exactly what you mean: "with and without fine-tuning", not "before and
  after"; "frozen encoder" and "fine-tuned encoder"; "background", not
  "surroundings"; "a clear sink", not "a person would see a sink".
- Hedge honestly, and only once: "we guess two possibilities", not "not yet
  tested". One short caveat where it applies ("these findings are local and may
  not generalise") beats a list of limits; posts have no "What this part does
  not show" section.
- A light touch of voice is welcome: "garbage in, garbage out", or a question
  to the reader ("In this case we agree with the network: it is a desk. What
  about you?").

## Structure of a part

- Open on a figure that shows what the part is about, under a title on one line
  with the part's name below it. No text before the figure.
- The intro states the problem and says in one or two plain sentences what the
  part does: "In this post, we look at the failure modes of the classifier and
  compare, visually, the space its encoder builds when frozen and when
  fine-tuned." Name the topics; do not number them.
- Keep one setup. The series studies OBJ_BG only; other variants appear once,
  where the dataset is presented.
- Methods get one short paragraph each, named by their usual name and
  abbreviation (region swap; contrastive activation addition, CAA), with a link
  to the paper and to the part that gives the details: "Details are in part 3."
  Do not explain in place what another part explains.
- No side notes for what belongs in the text. A warning goes at the end of its
  section, or as a hover on the figure it warns about.
- Definitions go in glossary hovers on the word (convolution, normal), not in a
  section of their own and not inline.
- End on a **Conclusion** in prose, never bullet points: what we found, in a few
  sentences, then one sentence on what the next part does, linked.
- Every cited paper is linked where the text names it and again in the closing
  References list ([pages.md](pages.md)). Link the method instead of
  re-explaining it ("UMAP maps can mislead": give the link, not the essay).
  Link the code a part relies on when there is code to show.

## Numbers

- A number earns its place only if the reader can read it. If its scale needs
  explaining, explain it where it appears, or drop the number and keep the
  point in words (part 2 dropped every stage-3 position for that reason).
- Numbers that back a claim are welcome: "training holds only 80 sinks against
  231 cabinets"; the model's parameter count and the GPU it ran on.
- Tables stay small: two numbers in one cell ("fine-tuned / frozen") rather
  than two columns, no redundant metric (mean class accuracy made F1
  redundant), no column nothing reads.
- In the point-cloud series every result number comes from the results
  registry through `data-r` ([blog-point-cloud-post.md](blog-point-cloud-post.md)).

## Figures and viewers

- Vital information is shown, not told: a figure, table or viewer over a
  paragraph.
- A legend holds the reading key in one easy line under the figure ("green: the
  neighbours are of the right class; orange: of the wrong one"), never small
  text inside the figure.
- Viewer labels are terse: "true label / prediction", not a sentence. Credits
  for dataset scans are stated once in the intro, not under every viewer.
- Colour keeps one meaning per post. Blue already means "the object" against
  its background, so heatmaps use purple to orange. Nothing white in dark mode.
- Viewers are centred. Settings panels are hidden by default or set to the
  side; an opening figure has no zoom or reset buttons.
- Interaction helps reading: points on a map open a small viewer near the
  pointer; a pipeline has a play button, and a step that changes the object
  (turning it upright, stretching it) shows the change as it plays.
- Folds and notes never push the text around: an opened note floats over it.
- Everything fits on a phone.

## Real scans

Only the approved ScanObjectNN renders appear, with their NOTICE; no dataset
indices, object numbers or download links. The dataset's terms are stated once,
in the intro, next to the link to the dataset's page.
