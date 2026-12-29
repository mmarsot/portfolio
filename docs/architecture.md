# Architecture

The site is a folder of static files. What is in `site/` on `main` is exactly
what visitors get: there is no build step and no server code. The scripts are
the Insusty page's try-it box ([try-it-box.md](try-it-box.md)), the
company workflow player ([workflow-player.md](workflow-player.md)), the
draft Threat Lab that reuses it ([threat-lab.md](threat-lab.md)), the
blog's point-cloud explorer, layer viewer and hand-written `<pc-view>` object
viewer ([blog-point-cloud-post.md](blog-point-cloud-post.md)) and the
threat-model post's table viewers ([pages.md](pages.md#blog)) and the script
that opens figures full size (`site/assets/js/figure-viewer.js`); the detector,
the player's recorded runs, the explorer and the layer viewer are committed
already built, so deploying still builds nothing.

## From commit to visitor

```mermaid
flowchart LR
    edit["Edit HTML/CSS in site/"] --> check["tools/check.sh<br/>(locally and in CI)"]
    check -->|pull request| review["Review"]
    review -->|merge to main| workflow["Pages workflow:<br/>check, then upload site/"]
    workflow --> pages["GitHub Pages<br/>mmarsot.github.io/portfolio/"]
    pages --> visitor["Visitor's browser"]
```

## Why plain HTML

There is one shared stylesheet pair and a handful of pages. A static site
generator would add a toolchain, templates and a build step to save a few
repeated lines of header and footer. Once the repetition starts to hurt (many
project pages), a small generator can be introduced in its own pull request.

## Rules the pages follow

- **Relative paths only.** The site is served under `/portfolio/`, so a link
  such as `/assets/...` would point outside it. Pages link with `../../assets/...`
  and the tests reject root-relative links. The one exception is the link
  preview tags (below), whose `og:url` and `og:image` must be absolute.
- **Nothing from another origin.** No fonts, scripts, images or analytics from
  elsewhere, so visitors are not tracked. The tests check pages, CSS, SVG and
  scripts, and that no script opens a network connection. The one exception
  is the try-it box's model, downloaded from Hugging Face only when a visitor
  asks for it; its worker may fetch nothing else
  ([Private AI in the try-it box](try-it-private-ai.md)). The blog's point-cloud
  explorer, layer viewer and `<pc-view>` object viewer
  (`site/assets/js/pc-view/pc-view.js`) fetch too, but only their own bundles
  from this site ([the point-cloud classifier post](blog-point-cloud-post.md)).
- **Light and dark.** Colours are CSS custom properties in
  `site/assets/css/site.css`; the dark values apply through
  `prefers-color-scheme`. SVG diagrams carry their own light and dark styles;
  the point-cloud posts' generated figures get theirs from
  `tools/blog-figures/svg.mjs` (one dark twin per colour), and their cards turn
  dark with them. Photo renders stay on white cards in both themes.
  Every text and control colour pair meets WCAG AA (4.5:1 for text, 3:1 for
  shapes and controls) in both themes.
- **One look.** The "Warm Signal" look: cream and deep teal, with coral as
  decoration only (never text or a control's only cue). `type.css` holds the
  three typefaces, served from `site/assets/fonts/` with their SIL Open Font
  License texts, and the heading scale; `identity.css`, linked last, adds the
  rounded cards, pill buttons, the colour shapes behind each title and the
  one entrance motion, which runs only without `prefers-reduced-motion`.
- **Accessible by default.** `html-validate` runs its recommended and
  accessibility rules; every page has a skip link, landmarks and visible focus.

## Design rules

- **Cards in a row line up.** Home and Blog cards share columns, and on the Blog
  page a row's pictures and titles start at the same height.
- **What can be pressed looks it.** A card that leads somewhere opens from
  anywhere on it, lifts under a pointer and shows an arrow; a card with no link
  stays flat. A press on a button, menu link or linked card shows.
- **A figure can be read on a phone.** Still figures of the posts, the thesis
  and the papers open full size, from a button beside them or a tap on the
  picture. The script adds both, so without JavaScript the pages are unchanged.
- **Movement is short and optional.** It never hides text or delays reading,
  and it is off where the device asks for reduced motion.
- **Not wanted:** text decode (letters scrambling into words), confetti bursts,
  and effects like them.

## The company checkpoint diagram

`site/assets/img/company-checkpoint.svg` is drawn by hand for the Insusty
page. It shows a made-up company where every message an AI assistant sends on
passes the privacy detector first. The page repeats its content as a numbered
list, so the diagram is never the only way to read it.
`company-checkpoint-focus.svg` is a smaller drawing of one path of it: AI
assistant, privacy checkpoint, then the recipients outside the company. It is
the figure on the home page's Privacy Coach project card, drawn at the card's
own size so its titles stay readable there.

## Link previews

Every page's `<head>` carries Open Graph tags (`og:title`, `og:description`,
`og:type`, `og:url`, `og:image`), `twitter:card` and a light and a dark `theme-color`, so
a link shared on LinkedIn or in a chat shows the page's title, summary and the
share picture. Preview services read `og:url` and `og:image` only as absolute
URLs; `tests/previews.test.mjs` pins both to `https://mmarsot.github.io/portfolio/`,
checks that the picture is a file of the site and that the title and summary
repeat the page's own. A page loads nothing from these tags. There is no
canonical link and no JSON-LD: one would be an absolute `href`, the other an
inline script, and the site allows neither.

`site/assets/img/share-card.png` (1200 × 630) is a screenshot of
`tools/share-card.html`, which uses the site's fonts, colours and point-cloud
drawing, and no photo of a person. To change it, edit that file, open it in a
browser with a 1200 × 630 viewport and save a screenshot over the PNG.
