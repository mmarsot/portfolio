/**
 * The method diagram of part 3: how the CAA heatmap is made, in two panels on one row.
 * Direction: the rows of all training chairs and of all training tables, at the end of stage 3, as
 * two clouds with their averages ringed, and the arrow from the chair average to the table average.
 * Project: one scan's rows dropped at right angles onto the line through the two averages, each
 * coloured by where it lands on the page's purple-to-orange scale, which runs half a direction past
 * each average and clamps beyond (the class-pair figure's scale, 1.5). A sketch: its dots are
 * seeded or hand-placed, made-up points.
 */
import { colours, element, seededRandom, svgDocument, text } from "./svg.mjs";

/** The page's purple-to-orange ramp (attribution-views.css): purple is the chair end, orange the table end. */
const RAMP = ["#5e3c99", "#a593cf", "#c9c3b8", "#eba16c", "#b84e14"];
const RAMP_DARK = ["#c2a5f0", "#7d66a8", "#5d6966", "#ad6a3c", "#ff9a5c"];
const [CHAIR, TABLE] = [RAMP[0], RAMP[4]];

/** The ramp's dark-theme twins, which svg.mjs does not know, so nothing turns pale on a dark page. */
const darkRamp = `<style>@media (prefers-color-scheme: dark) {${RAMP.map(
  (light, index) =>
    `[fill="${light}"]{fill:${RAMP_DARK[index]}}[stroke="${light}"]{stroke:${RAMP_DARK[index]}}`,
).join("")}}</style>`;

/** Narrow enough that 14-unit text stays above 13 px where a phone draws the figure about 348 px wide. */
const WIDTH = 360;
const HEIGHT = 188;
const PANEL = 174;
const PANEL_X = [4, 182];
/** Within a panel: where the two averages sit, and the length of the direction between them. */
const CHAIR_X = 52;
const TABLE_X = 122;
const MIDDLE_Y = 116;
const LABEL_Y = 176;
/** The colour scale runs from 1.5 times the half-direction on the chair side to the same on the table side. */
const SCALE = 1.5;

/** A panel's frame and its one-word title. */
const panel = (x, title) => [
  element("rect", { x, y: 4, width: PANEL, height: HEIGHT - 8, rx: 10, fill: "none", stroke: colours.grid }),
  text(x + PANEL / 2, 28, title, { "font-size": 15, "font-weight": 700, "text-anchor": "middle" }),
];

/** A one-word label in a class's colour, under a mark. */
const label = (x, words, fill) => text(x, LABEL_Y, words, { "font-size": 14, fill, "text-anchor": "middle" });

/** A cloud of made-up rows around a centre, the same for every build. */
function cloud(seed, centreX, centreY, count) {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => {
    const angle = 2 * Math.PI * random();
    const radius = Math.sqrt(random());
    return [centreX + 19 * radius * Math.cos(angle), centreY + 34 * radius * Math.sin(angle)];
  });
}

const dot = ([x, y], fill, extra = {}) => element("circle", { cx: x, cy: y, r: 3, fill, ...extra });

/** A class average: a ring in the class colour, larger than any row. */
const ring = (x, y, stroke) =>
  element("circle", { cx: x, cy: y, r: 6, fill: colours.surface, stroke, "stroke-width": 3 });

/** A straight arrow with an open head, over a halo in the page colour so it reads across the dots. */
function arrow(x1, y1, x2, y2) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = (turn) => `${x2 - 7 * Math.cos(angle + turn)},${y2 - 7 * Math.sin(angle + turn)}`;
  const d = `M${x1},${y1} L${x2},${y2} M${head(0.5)} L${x2},${y2} L${head(-0.5)}`;
  const line = { d, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" };
  return [
    element("path", { ...line, stroke: colours.surface, "stroke-width": 6 }),
    element("path", { ...line, stroke: colours.text, "stroke-width": 2.5 }),
  ];
}

/** Panel 1: the two clouds of training rows, their averages ringed, and the arrow between them. */
function directionPanel(x) {
  return [
    ...panel(x, "Direction"),
    ...cloud(3, x + CHAIR_X, MIDDLE_Y, 22).map((point) => dot(point, CHAIR)),
    ...cloud(7, x + TABLE_X, MIDDLE_Y, 22).map((point) => dot(point, TABLE)),
    ...arrow(x + CHAIR_X + 9, MIDDLE_Y, x + TABLE_X - 9, MIDDLE_Y),
    ring(x + CHAIR_X, MIDDLE_Y, CHAIR),
    ring(x + TABLE_X, MIDDLE_Y, TABLE),
    label(x + CHAIR_X, "chairs", CHAIR),
    label(x + TABLE_X, "tables", TABLE),
  ];
}

/** Panel 2: one scan's rows dropped onto the line through the two averages, coloured where they land. */
function projectPanel(x) {
  const lineY = 138;
  const centre = x + (CHAIR_X + TABLE_X) / 2;
  const half = (TABLE_X - CHAIR_X) / 2;
  const [left, right] = [centre - SCALE * half, centre + SCALE * half];
  const step = (right - left) / RAMP.length;
  /** The ramp colour of a landing place, clamped at both ends as the page's scale is. */
  const shade = (rowX) => RAMP[Math.max(0, Math.min(RAMP.length - 1, Math.floor((rowX - left) / step)))];
  const rows = [18, 40, 62, 78, 96, 112, 134, 156].map((offset, index) => [
    x + offset,
    [58, 92, 72, 50, 84, 62, 96, 54][index],
  ]);
  return [
    ...panel(x, "Project"),
    element("line", { x1: x + 10, y1: lineY, x2: x + PANEL - 10, y2: lineY, stroke: colours.muted }),
    ...RAMP.map((fill, index) =>
      element("rect", { x: left + index * step, y: lineY - 3, width: step, height: 6, fill }),
    ),
    ...rows.map(([rowX, rowY]) =>
      element("line", {
        x1: rowX,
        y1: rowY + 4,
        x2: rowX,
        y2: lineY - 4,
        stroke: colours.muted,
        "stroke-dasharray": "2 2",
      }),
    ),
    ...rows.map(([rowX, rowY]) => dot([rowX, rowY], shade(rowX), { r: 4 })),
    ...rows.map(([rowX]) => element("circle", { cx: rowX, cy: lineY, r: 1.5, fill: colours.text })),
    ring(x + CHAIR_X, lineY, CHAIR),
    ring(x + TABLE_X, lineY, TABLE),
    label(x + CHAIR_X, "chair", CHAIR),
    label(x + TABLE_X, "table", TABLE),
  ];
}

/** @returns {string} the SVG. */
export function caaProcessFigure() {
  const [first, second] = PANEL_X;
  return svgDocument(
    {
      width: WIDTH,
      height: HEIGHT,
      title: "How the CAA heatmap is made, in two steps",
      description:
        "A sketch with made-up dots. Direction: the rows of all training chairs (purple) and of all training tables (orange), at the end of stage 3, as two clouds, each with its average ringed, and an arrow from the chair average to the table average. Project: the rows of one scan, each dropped at right angles onto the line through the two averages and coloured by where it lands: purple at the chair average, orange at the table average, and the same colours past either end.",
    },
    [darkRamp, ...directionPanel(first), ...projectPanel(second)],
  );
}
