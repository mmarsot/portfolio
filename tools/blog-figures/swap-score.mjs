/**
 * The swap player's still pictures, part 3: swap-score.svg, one panel per order with the chair
 * score of the step viewers' real chair and table as regions are switched one by one, the default
 * region's switch in the accent colour in both; and swap-jumps.svg, that region's jumps in all 64
 * orders with their mean (its credit), for the credit's row. First training run. The marks come from the
 * player's own scene.js, fed the player's own data (swap-player.json), and the panels are stacked
 * as on a phone, so the pictures are the page's drawings for its default region.
 */
import { PANEL, STRIP, TICKS, panelFrame } from "../../site/assets/js/swap-player/layout.js";
import { panelScene, stripScene, ticksScene } from "../../site/assets/js/swap-player/scene.js";
import { placeOf } from "../../site/assets/js/swap-player/selection.js";
import { HALO } from "./class-dots.mjs";
import { colours, element, escape, svgDocument } from "./svg.mjs";

/** The site's accent, which svg.mjs's dark twins do not know: its own dark twin follows. */
const ACCENT = "#0b6e66";
const darkAccent = `<style>@media (prefers-color-scheme: dark) {[fill="${ACCENT}"]{fill:#5fd6c8}[stroke="${ACCENT}"]{stroke:#5fd6c8}}</style>`;
/** Where the axis line and the tick row sit under a plot, as the page's slider puts them. */
const AXIS_Y = PANEL.height + 8;
const TICKS_Y = PANEL.height + 15;
const PANEL_BLOCK = TICKS_Y + TICKS.height;
const GAP = 20;
/** The strip's drawing width: about the two viewers' width beside the credit box on a phone. */
const JUMPS_WIDTH = 280;
const THUMB = 10;

/** How each role of scene.js is painted in a picture that has no stylesheet. */
const ROLES = {
  "swap-title": { fill: colours.text },
  "swap-muted": { fill: colours.muted },
  "swap-grid": { stroke: colours.grid },
  "swap-score-line": { fill: "none", stroke: colours.text, "stroke-width": 2 },
  "swap-thick-step": { stroke: ACCENT, "stroke-width": 6, "stroke-linecap": "round" },
  "swap-thick-dot": { fill: ACCENT, stroke: colours.surface, "stroke-width": 1.5 },
  "swap-halo": { fill: colours.text, ...HALO },
  "swap-jump": { fill: colours.floor },
  "swap-own-jump": { fill: ACCENT, stroke: colours.surface, "stroke-width": 1.5 },
  "swap-mean": { stroke: colours.text, "stroke-width": 2, "stroke-dasharray": "4 3" },
};

/** scene.js's marks as SVG text, moved down by dy. */
const paint = (marks, dy) =>
  element(
    "g",
    { transform: `translate(0 ${dy})` },
    marks
      .map(({ tag, role, attributes, text }) =>
        element(tag, { ...attributes, ...ROLES[role] }, text === undefined ? undefined : escape(text)),
      )
      .join(""),
  );

/**
 * One order's panel: its plot, the axis line with the thumb under the picked step, and the ticks.
 * @returns {string[]}
 */
function panel(data, order, step, top) {
  const { x } = panelFrame();
  return [
    paint(panelScene(data, order, step), top),
    element("line", {
      x1: PANEL.left,
      y1: top + AXIS_Y,
      x2: PANEL.right,
      y2: top + AXIS_Y,
      stroke: colours.muted,
      "stroke-width": 2,
    }),
    element("circle", {
      cx: x(placeOf(data, step)[order]),
      cy: top + AXIS_Y,
      r: THUMB - 1,
      fill: ACCENT,
      stroke: colours.surface,
      "stroke-width": 2,
    }),
    paint(ticksScene(), top + TICKS_Y),
  ];
}

/**
 * The two panels for the default region, stacked.
 * @param {{ regions: number, orders: number, default_step: number, tracks: { first: number[],
 *   second: number[] }, steps: { first: number[], second: number[] }, credit: number[],
 *   jumps: number[][] }} data - the swap player's swap-player.json.
 * @returns {string} the SVG.
 */
export function swapScoreFigure(data) {
  const step = data.default_step;
  const second = PANEL_BLOCK + GAP;
  return svgDocument(
    {
      width: PANEL.width,
      height: second + PANEL_BLOCK,
      title: "One region moves the chair score by a different amount in each order",
      description:
        "Two panels drawn alike, one per order: the chair score of one real chair and one real table, first training run, against the number of regions switched from the table to the chair, out of 32. The same region's switch is drawn in the accent colour in both: a small jump when it is switched 9th in the first order, a much larger one when it is switched 2nd in the second.",
    },
    [darkAccent, ...panel(data, "first", step, 0), ...panel(data, "second", step, second)],
  );
}

/**
 * The default region's 64 jumps as a strip, drawn at a phone's width for the credit's row.
 * @param {Parameters<typeof swapScoreFigure>[0]} data - the swap player's swap-player.json.
 * @returns {string} the SVG.
 */
export function swapJumpsFigure(data) {
  return svgDocument(
    {
      width: JUMPS_WIDTH,
      height: STRIP.height,
      title: "One region's jumps in all 64 orders, and their mean: its credit",
      description:
        "The jump in the chair score when one region is switched, in each of the 64 orders, as dots along one axis: most are small, a few large. The two orders shown above are in the accent colour, at +0.25 and +1.70. A dashed line marks their mean, 0.97: the region's credit against this table.",
    },
    [darkAccent, paint(stripScene(data, data.default_step, JUMPS_WIDTH), 0)],
  );
}
