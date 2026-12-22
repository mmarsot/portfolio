/**
 * The removal-curve chart of part 3, showing the first training run alone (the page gives
 * the other two runs in its table view). The reading key lives in the page's legend line, not in the
 * drawing. Drawn from part-3-inputs-swap.json.
 */
import { grid, marker, minus } from "./dot-plot.mjs";
import { HALO } from "./class-dots.mjs";
import { linear } from "./layer-rows.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const LEFT = 48;
const RIGHT = 362;
const FIRST_RUN = 0;

/** A polyline path through a curve's points. */
const pathOf = (points) =>
  points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");

/** A bold value label beside a marker, with a halo so the curves never cut through it. */
const valueLabel = (x, y, words) => text(x, y, words, { "font-size": 13, "font-weight": 700, ...HALO });

/**
 * The removal curve of the first training run: the mean chair score, as a share of its starting
 * value, as regions are switched back to the table in the map's order (solid) and in random order (dashed). A dot on
 * each curve marks the region count that takes the score halfway to the table's.
 * @param {{ removal_curves: { regions: number, runs: object[] } }} inputs - the whole part-3-inputs-swap.json.
 * @returns {string} the SVG.
 */
export function firstRunRemovalFigure({ removal_curves: curves }) {
  const run = curves.runs[FIRST_RUN];
  const top = 40;
  const bottom = 220;
  const x = linear(0, curves.regions, LEFT, RIGHT);
  const y = linear(-30, 100, bottom, top);
  const curve = (values) => pathOf(values.map((value, index) => [x(index), y(value)]));
  const halfMap = [x(run.halve_map), y(run.map[run.halve_map])];
  const halfRandom = [x(run.halve_random), y(run.random[run.halve_random])];
  const body = [
    text(LEFT, 24, "chair score, % of its value on the whole chair", {
      "font-size": 13,
      fill: colours.muted,
    }),
    ...grid(x, [0, 8, 16, 24, 32], top, bottom, String),
    ...[0, 50, 100].map((value) =>
      text(LEFT - 6, y(value) + 4.5, minus(value), {
        "font-size": 13,
        fill: colours.muted,
        "text-anchor": "end",
      }),
    ),
    element("line", { x1: LEFT, y1: y(0), x2: RIGHT, y2: y(0), stroke: colours.muted, "stroke-width": 1 }),
    element("path", {
      d: curve(run.random),
      fill: "none",
      stroke: colours.muted,
      "stroke-width": 2.5,
      "stroke-dasharray": "6 4",
    }),
    element("path", {
      d: curve(run.map),
      fill: "none",
      stroke: colours.series[FIRST_RUN],
      "stroke-width": 3,
    }),
    marker(FIRST_RUN, ...halfMap),
    valueLabel(halfMap[0] + 10, halfMap[1] - 8, String(run.halve_map)),
    marker(FIRST_RUN, ...halfRandom, { hollow: true, ink: colours.muted }),
    valueLabel(halfRandom[0] + 10, halfRandom[1] - 8, String(run.halve_random)),
    text(RIGHT, bottom + 38, "regions switched back, out of 32", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "end",
    }),
  ];
  return svgDocument(
    {
      width: 380,
      height: bottom + 50,
      title: "Switching regions back in the map's order lowers the chair score faster than random order",
      description: `Mean chair score of the first training run, as a share of its starting value, against the number of regions switched back to the table, out of ${curves.regions}. In the map's order the score falls much faster than in random order: it is halfway to the table's after ${run.halve_map} regions, against ${run.halve_random} in random order.`,
    },
    body,
  );
}
