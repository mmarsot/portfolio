/**
 * Shared pieces of the part-4 figures that draw one row per class: three training runs on the same
 * row, told apart by marker shape and by a small vertical offset (so equal values do not hide each
 * other), and the legend that names them.
 */
import { marker, RUN_WORDS } from "./dot-plot.mjs";
import { colours, element, text } from "./svg.mjs";

/** Vertical offsets of the first, second and third run inside a row. */
export const RUN_OFFSET = [-7, 0, 7];

/** A text label with a halo in the page colour, so grid lines never cut through it. */
export const HALO = { stroke: colours.surface, "stroke-width": 4, "paint-order": "stroke" };

/**
 * The legend naming the three runs side by side.
 * @param {number} y - the legend's centre line.
 * @returns {string[]} the elements.
 */
export function runLegend(y) {
  return RUN_WORDS.flatMap((name, run) => {
    const x = 16 + run * 104;
    return [marker(run, x, y), text(x + 14, y + 4.5, name, { "font-size": 13 })];
  });
}

/**
 * A line from a class's lowest to its highest value, with one marker per run on it.
 * @param {{ scale: (value: number) => number, y: number, values: number[] }} row - the row.
 * @returns {string[]} the elements.
 */
export function runDots({ scale, y, values }) {
  const spread = element("line", {
    x1: scale(Math.min(...values)),
    y1: y,
    x2: scale(Math.max(...values)),
    y2: y,
    stroke: colours.grid,
    "stroke-width": 3,
  });
  return [spread, ...values.map((value, run) => marker(run, scale(value), y + RUN_OFFSET[run]))];
}
