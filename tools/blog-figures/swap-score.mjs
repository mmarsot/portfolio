/**
 * The swap-score chart of part 3: the chair score of the step viewers' real chair and
 * table as regions are switched one by one, in the viewers' two orders, with one region's step drawn
 * thick on each line, and under it that region's jumps in all 64 orders with their mean (its credit).
 * First training run. The reading key lives in the page's legend line. Drawn from
 * part-3-swap-score.json (aggregates of registry/scripts/part3/swap_score_track.py).
 */
import { HALO } from "./class-dots.mjs";
import { minus } from "./dot-plot.mjs";
import { linear } from "./layer-rows.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const WIDTH = 380;
const LEFT = 40;
const RIGHT = 366;
const TOP = 34;
const BOTTOM = 232;
const STRIP_MIDDLE = 344;
const DOT = 2.8;
/** Drawn 380 wide and shown down to 348 px on a phone: 15 px text stays above 13 px there. */
const SIZE = 15;
/** The site's accent, which svg.mjs's dark twins do not know: its own dark twin follows. */
const ACCENT = "#0b6e66";
const darkAccent = `<style>@media (prefers-color-scheme: dark) {[fill="${ACCENT}"]{fill:#5fd6c8}[stroke="${ACCENT}"]{stroke:#5fd6c8}}</style>`;
const VIEWER_STATES = [0, 11, 21, 32];

const small = { "font-size": SIZE, fill: colours.muted };

/** A stepped path: flat at each state's score, then straight up or down at the switch. */
const steppedPath = (scores, x, y) =>
  scores
    .map((score, k) =>
      k === 0 ? `M${x(0).toFixed(1)} ${y(score).toFixed(1)}` : `H${x(k).toFixed(1)} V${y(score).toFixed(1)}`,
    )
    .join(" ");

/** One region's switch on a line: the vertical step at its position, thick and in the accent. */
const thickStep = (scores, step, x, y) =>
  element("line", {
    x1: x(step),
    y1: y(scores[step - 1]),
    x2: x(step),
    y2: y(scores[step]),
    stroke: ACCENT,
    "stroke-width": 6,
    "stroke-linecap": "round",
  });

/**
 * Places the 64 jumps as a dot strip (a beeswarm): in value order, each dot at its value and at the
 * height nearest the middle line where it clears the dots already placed, so no dot moves sideways.
 * @returns {{ cx: number, cy: number, index: number }[]} the dot centres, with each jump's order index.
 */
function swarm(values, scale, middle, radius) {
  const placed = [];
  const clear = (cx, cy) => placed.every((dot) => Math.hypot(dot.cx - cx, dot.cy - cy) >= radius * 2 + 0.6);
  const byValue = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
  for (const { value, index } of byValue) {
    const cx = scale(value);
    let offset = 0;
    while (!clear(cx, middle + offset)) {
      offset = offset > 0 ? -offset : -offset + 0.5;
    }
    placed.push({ cx, cy: middle + offset, index });
  }
  return placed;
}

/**
 * @param {{ tracks: { first: number[], second: number[] }, highlight: { step: { first: number, second: number },
 *   jump: { first: number, second: number }, jumps_64: number[], credit: number } }} inputs - part-3-swap-score.json.
 * @returns {string} the SVG.
 */
export function swapScoreFigure({ tracks, highlight }) {
  const x = linear(0, tracks.first.length - 1, LEFT, RIGHT);
  const y = linear(-3, 12, BOTTOM, TOP);
  const jumpX = linear(-0.5, 7, LEFT, RIGHT);
  const dots = swarm(highlight.jumps_64, jumpX, STRIP_MIDDLE, DOT);
  const top = Math.min(...dots.map((dot) => dot.cy));
  const axis = Math.max(...dots.map((dot) => dot.cy)) + 12;
  const labelX = x(5.5);
  const labelY = y(3.4);
  const body = [
    darkAccent,
    text(LEFT, 22, "chair score", small),
    ...[0, 5, 10].flatMap((value) => [
      element("line", { x1: LEFT, y1: y(value), x2: RIGHT, y2: y(value), stroke: colours.grid }),
      text(LEFT - 6, y(value) + 5, String(value), { ...small, "text-anchor": "end" }),
    ]),
    ...[0, 11, 16, 21, 32].map((value) =>
      text(x(value), BOTTOM + 20, String(value), { ...small, "text-anchor": "middle" }),
    ),
    text(RIGHT, BOTTOM + 40, "regions switched", { ...small, "text-anchor": "end" }),
    element("path", {
      d: steppedPath(tracks.second, x, y),
      fill: "none",
      stroke: colours.muted,
      "stroke-width": 2,
      "stroke-dasharray": "5 4",
    }),
    element("path", {
      d: steppedPath(tracks.first, x, y),
      fill: "none",
      stroke: colours.text,
      "stroke-width": 2.5,
    }),
    thickStep(tracks.second, highlight.step.second, x, y),
    thickStep(tracks.first, highlight.step.first, x, y),
    ...VIEWER_STATES.map((k) =>
      element("circle", {
        cx: x(k),
        cy: y(tracks.first[k]),
        r: 5,
        fill: colours.text,
        stroke: colours.surface,
        "stroke-width": 2,
      }),
    ),
    ...[highlight.step.second, highlight.step.first].map((step, index) => {
      const scores = index === 0 ? tracks.second : tracks.first;
      const top = y(Math.max(scores[step - 1], scores[step]));
      return element("line", {
        x1: labelX,
        y1: labelY + 6,
        x2: x(step) + (index === 0 ? 3 : -3),
        y2: top - 6,
        stroke: ACCENT,
        "stroke-width": 1.5,
      });
    }),
    text(labelX, labelY, "same region", {
      "font-size": SIZE,
      "font-weight": 700,
      fill: ACCENT,
      "text-anchor": "middle",
      ...HALO,
    }),
    element("line", { x1: LEFT, y1: axis, x2: RIGHT, y2: axis, stroke: colours.grid }),
    ...[0, 2, 4, 6].map((value) =>
      text(jumpX(value), axis + 19, minus(value), { ...small, "text-anchor": "middle" }),
    ),
    text(RIGHT, STRIP_MIDDLE - 10, "64 jumps", { ...small, "text-anchor": "end" }),
    ...dots.map(({ cx, cy, index }) =>
      // Orders one and two are the two lines above: their jumps are the first two of the 64.
      index < 2
        ? element("circle", { cx, cy, r: 4.5, fill: ACCENT, stroke: colours.surface, "stroke-width": 1.5 })
        : element("circle", { cx, cy, r: DOT, fill: colours.floor }),
    ),
    element("line", {
      x1: jumpX(highlight.credit),
      y1: top - 8,
      x2: jumpX(highlight.credit),
      y2: axis,
      stroke: colours.text,
      "stroke-width": 2,
      "stroke-dasharray": "4 3",
    }),
    text(jumpX(highlight.credit) + 6, top - 2, "its credit", {
      "font-size": SIZE,
      "font-weight": 700,
      ...HALO,
    }),
  ];
  return svgDocument(
    {
      width: WIDTH,
      height: axis + 30,
      title: "One region moves the chair score by a different amount in each order; its credit is the mean",
      description:
        "Top: the chair score of one real chair and one real table, first training run, against the number of regions switched from the table to the chair, out of 32, in two orders: solid with dots at the four step views, dashed for the second order. The same region's switch is drawn thick on both lines: a small jump in the first order, a much larger one in the second. Bottom: that region's jump in each of the 64 orders, with their mean marked: its credit against this table.",
    },
    body,
  );
}
