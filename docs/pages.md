# The site's pages

The home page (`site/index.html`) presents Mathieu: an introduction, the
research themes, the skills, and three cards leading to the sections. The
introduction names the three themes, as pills that jump to their cards, and
ends with one row of profile links; it does not repeat the menu's links. The
skills are grouped under the theme names, beside one general machine learning
group. Each section has its own page:

| Page     | File                       | What it holds                                                       |
| -------- | -------------------------- | ------------------------------------------------------------------- |
| Research | `site/research/index.html` | The PhD thesis card, then one card per paper                        |
| Blog     | `site/blog/index.html`     | One card per post, the latest published first                       |
| Projects | `site/projects/index.html` | One card per project page ([adding a project](adding-a-project.md)) |

Every page has the same header: the name leads home and the menu reaches
Research, Blog and Projects. On the home, Research, Blog and Projects pages the
footer links to GitHub, Google Scholar and LinkedIn. The site never shows an
email address; the tests check it.

## Content rules

The pages are a profile: research, public projects and the blog. They name no
employer, client or sector, carry no CV figures and state only confirmed,
public facts. Research figures come from the thesis and the papers' arXiv
versions, with their source under each one, named in words ("From the 3DV
2022 paper, Fig. 1"). No page narrates its own sections (sentences like "This
site gathers..." or "a page for each..."); the tests check it.

## Research themes

"What I work on" presents the research themes the way a researcher presents a
domain: the foundation first (the PhD on 3D humans in motion), then what I work
on now (explainable AI, then LLMs in production). Each theme opens with a stage
label, a title and a short intro on the domain's question, on its own and
without a figure. A grid of the theme's projects follows, three to a row on a
wide screen, on the same columns as the cards further down. Each project card has
its kind (paper, post, project...), a title, a sentence on what was done and,
when there is a public figure, that figure with its source, named in words. A
paper's card also states the author's role, worded as on its Research card.
Work still being written is a card without a link, marked in progress; a dashed
card says more posts will follow. Public code may be linked; private code is marked
as such, never linked.
A card with a title link opens from anywhere on it, on the home, Blog and
Projects pages (`.card-link` in `site/assets/css/cards.css`); a series card's
part links open their own part. A card without a link stays flat.
Wherever the chair drawing for the post in progress appears on a page, a note
beside it says it is an illustration, not a result.
A figure drawn in both colour themes (the `figure-themed` class) sits on the
card; research images keep a white ground. Styles are in
`site/assets/css/themes.css`.

## Research

- The thesis PDF is served from `site/assets/docs/`, compressed to about 5 MB,
  so it stays readable if the archive moves. The defence slides sit beside it
  as a PDF export without speaker notes.
- Each paper card leads with its free full text (arXiv or HAL), then the
  publisher's version, code and BibTeX. The 2020 journal paper has no free
  copy, so its publisher's page comes first. Code hosted by INRIA is credited
  to INRIA on the card.
- Each paper's BibTeX is a file in `site/assets/docs/bibtex/`; its title must
  match the card's title, which the tests check.
- The introduction counts the 3D human motion papers; keep the count right
  when a paper is added. The page ends with "Since the PhD", one line per later
  theme under its home page name.

## Blog

A post that is still being written is a card with the `post-in-progress`
class: no link and no page. When the post is published, give it a page at
`site/blog/<post-name>/index.html`, with the
[link-preview tags](architecture.md#link-previews) every page carries, and turn
its card into a link.

### Groups of posts

The blog index shows posts in titled sections. A group is one
`section.post-group`: its `id` is the group's key, its `h2` the title readers
see, and its `ul.post-list` holds the cards. Today there is one group,
`interpretability`, for the posts that look inside the point-cloud classifier. A
post in no group sits in the last section, "Other posts".

- **Add a post to a group:** put its card (`li.post-card`) in that group's list,
  with the key on it: `data-group="interpretability"`. A card under "Other
  posts" has no `data-group`.
- **Create a group:** copy a group's section above "Other posts" with a new
  `id` and title, and give each of its cards that key.

`tests/blog.test.mjs` fails when a card's key and its section disagree, or when
a group is empty or has no title. In each section the latest published post
comes first and spans the full width, with its figure beside the text; the other
cards sit below it, three to a row (two when there are just two), with a figure
on top, in-progress posts after the published ones.

### References and current posts

Every post links the papers it relies on: inline where the text first names
each one, and again in a "References" section that ends the post, one entry
per paper with its authors, title link and venue. Link the paper's page (such
as arXiv or the publisher), never a dataset download. Other credits, such as
software licences, go in a paragraph after the list. The tests check that each
post ends with a References section, that every entry links its paper, and that
each of those links also appears in the text before it.

The three parts of "Explaining a 3D point-cloud classifier" sit in the
`interpretability` group, latest first; the series is complete in its first version, so no in-progress card follows
([the point-cloud classifier post](blog-point-cloud-post.md)).

"Model quantization" (`blog/model-quantization/`) comes first in the same group: it shrinks the series'
classifier from 149.6 MB to 9.76 MB by looking for the layers that can be stored in fewer bits or removed.
Its four figures are drawn by `tools/blog-figures/quantization.mjs` and `gptq-example.mjs` through
`build.mjs`; the first reads `quantization-inputs.json`, the second works out a made-up example. Its
rounding explorer (`site/assets/js/rounding-explorer/`) is a slider for the bits per weight: `data.js` holds
the study's numbers, `draw.js` the two drawings. It fetches nothing and stays hidden without JavaScript,
where the table under it gives the same sizes and scores. Numbers from the results registry carry `data-r`,
as in the series. The page shows no point of a scan. `tests/model-quantization.test.mjs` and
`tests/rounding-explorer.test.mjs` check it.

"Compressing GLiNER" (`blog/compressing-gliner/`) comes first under "Other posts": how quantization works, on
the model behind Insusty Privacy Coach, which it links. Its opening figure is drawn in the page, so each part
gives its bits on hover, focus or tap; the five others come from `tools/blog-figures/compressing-gliner.mjs` and
`gliner-structure.mjs` through `build.mjs`, which read `compressing-gliner-inputs.json`. Its explorer
(`site/assets/js/block-scales/`) rounds made-up numbers with one scale or one per block, fetches nothing and stays
hidden without JavaScript. `tests/compressing-gliner.test.mjs` checks it.

"How do you know an AI assistant's guardrails work?" (`blog/threat-model-ai-assistant/`) is out in its first version,
under "Other posts". Its tables are generated with their numbers outside this repository; three small
viewers above three of them (the attack path, the guard switch and the coverage filter, in
`site/assets/js/threat-model/`) read those tables in the page, fetch nothing, and leave the page
whole without JavaScript. Four of its tables fold behind a "Table view" switch; only the table of every threat starts open. It opens on
one attack scene of seven steps (`ol.tm-steps`), each tagged with who controls it: attacker,
system, guard or model. What the two models wrote is in a `details.tm-reveal` block, closed until
the reader opens it, and the post ends with a seven-item checklist (`ol.tm-checklist`). These
need no script; their styles are in `threat-model-story.css`.

"Fool the scorer" (`blog/fool-the-scorer/`) is the first card under "Other posts": a reader writes the leak a
tricked assistant sends, picks a guard and checks the scorer's count ([its page](scorer-bench.md)).

"Attack an AI assistant" (`blog/attack-an-ai-assistant/`) follows it: a reader picks
an attack and a guard, then replays a recorded run in the workflow player ([the attack replay](attack-replay.md)).

The Blog introduction names the home page's themes.

## Projects

Each project card is one link to its page. A card may add a status line
(`project-status`) whose own links, such as a benchmark or a demo, are drawn
above the card-wide link so each stays clickable.

## The portrait

The home page shows a photo, `site/assets/img/portrait.jpg`, cut to a circle by
`.portrait`. To change it, replace that file with another square photo and keep
the short `alt` text. The photo sits small above the introduction on narrow
screens and beside it from 56rem up.
