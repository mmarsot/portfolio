/**
 * The removal-curve figure of part 4: the mean chair score, as a share of its starting value,
 * against the number of regions switched back to the table, in the map's order and in random
 * order. One panel per training run, stacked so that a phone shows each at full width; below each
 * panel the number of regions that takes the score halfway to the table's. Drawn from
 * part-4-inputs-swap.json.
 */
import { grid, marker, minus, runLabel } from "./dot-plot.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const LEFT = 48;
const RIGHT = 362;
const PLOT_HEIGHT = 112;
const PANEL = 210;
const TOP = 134;
const Y_MIN = -30;
const Y_MAX = 100;

/** A polyline path through a curve's points. */
const pathOf = (values, x, y) =>
  values
    .map((value, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)} ${y(value).toFixed(1)}`)
    .join(" ");

/**
 * @param {{ removal_curves: { regions: number, runs: object[] } }} inputs - the whole part-4-inputs-swap.json.
 * @returns {string} the SVG.
 */
export function removalCurvesFigure({ removal_curves: curves }) {
  const x = (count) => LEFT + (count / curves.regions) * (RIGHT - LEFT);
  const body = [
    text(16, 22, "Chair score as regions are removed", { "font-size": 14, fill: colours.muted }),
    element("line", { x1: 16, y1: 42, x2: 44, y2: 42, stroke: colours.text, "stroke-width": 3 }),
    text(52, 46.5, "in the map's order", { "font-size": 13 }),
    element("line", {
      x1: 200,
      y1: 42,
      x2: 228,
      y2: 42,
      stroke: colours.muted,
      "stroke-width": 3,
      "stroke-dasharray": "6 4",
    }),
    text(236, 46.5, "in random order", { "font-size": 13 }),
    text(16, 66, "Up: chair score, % of its value on the whole chair.", {
      "font-size": 13,
      fill: colours.muted,
    }),
    text(16, 83, "Across: regions removed, out of 32.", { "font-size": 13, fill: colours.muted }),
    text(16, 100, "Markers under a panel: regions removed before", { "font-size": 13, fill: colours.muted }),
    text(16, 117, "the score is halfway to the table's (filled: map's order).", {
      "font-size": 13,
      fill: colours.muted,
    }),
  ];
  const summary = [];
  curves.runs.forEach((run, index) => {
    const top = TOP + index * PANEL;
    const plotTop = top + 24;
    const bottom = plotTop + PLOT_HEIGHT;
    const y = (value) => plotTop + ((Y_MAX - value) / (Y_MAX - Y_MIN)) * PLOT_HEIGHT;
    body.push(
      ...runLabel(index, top + 6),
      ...grid(x, [0, 8, 16, 24, 32], plotTop, bottom, String),
      ...[0, 50, 100].map((value) =>
        text(LEFT - 6, y(value) + 4.5, minus(value), {
          "font-size": 13,
          fill: colours.muted,
          "text-anchor": "end",
        }),
      ),
      element("line", { x1: LEFT, y1: y(0), x2: RIGHT, y2: y(0), stroke: colours.muted, "stroke-width": 1 }),
      element("path", {
        d: pathOf(run.random, x, y),
        fill: "none",
        stroke: colours.muted,
        "stroke-width": 2.5,
        "stroke-dasharray": "6 4",
      }),
      element("path", {
        d: pathOf(run.map, x, y),
        fill: "none",
        stroke: colours.series[index],
        "stroke-width": 3,
      }),
      marker(index, x(run.halve_map), bottom + 36),
      text(x(run.halve_map) + 11, bottom + 40.5, String(run.halve_map), {
        "font-size": 13,
        "font-weight": 700,
      }),
      marker(index, x(run.halve_random), bottom + 36, { hollow: true }),
      text(x(run.halve_random) + 11, bottom + 40.5, String(run.halve_random), {
        "font-size": 13,
        "font-weight": 700,
      }),
    );
    summary.push(
      `run ${index + 1}: halfway after ${run.halve_map} regions in the map's order, ${run.halve_random} in random order`,
    );
  });
  const last = TOP + curves.runs.length * PANEL;
  return svgDocument(
    {
      width: 380,
      height: last - 4,
      title: "Removing regions in the map's order lowers the chair score faster than random order",
      description: `Mean chair score as a share of its starting value, against the number of regions removed, in three panels for the three training runs. In every run the map's order falls much faster than random order. The score is halfway to the table's after ${summary.join("; ")}.`,
    },
    body,
  );
}
