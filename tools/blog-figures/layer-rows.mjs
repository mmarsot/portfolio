/**
 * Shared pieces of the part-5 figures that list the network's places from the first stage to the
 * last: the order of the 13 places, their row labels with stage headers, the vertical position of
 * each row, and one run's three markers stacked inside a row so that equal values do not hide
 * each other.
 */
import { marker } from "./dot-plot.mjs";
import { colours, element, text } from "./svg.mjs";

/** The places a read-out is fitted at, in network order, with the stage header each one sits under. */
const ROWS = [
  { header: "Output of stages 0 to 2" },
  { site: "s0", label: "stage 0 · 1 cm" },
  { site: "s1", label: "stage 1 · 2 cm" },
  { site: "s2", label: "stage 2 · 4 cm" },
  { header: "Stage 3 · 8 cm cells" },
  { site: "in", label: "entrance" },
  ...[1, 2, 3, 4, 5, 6].map((block) => ({ site: `b${block}`, label: `block ${block}` })),
  { header: "Stage 4 · 16 cm cells" },
  { site: "in4", label: "entrance" },
  { site: "s4b1", label: "block 1" },
  { site: "s4", label: "output" },
];

/** Vertical offsets of the first, second and third run inside one row. */
export const OFFSETS = [-6, 0, 6];

/**
 * A linear map from data values to x positions.
 * @param {number} low - value at the left edge.
 * @param {number} high - value at the right edge.
 * @param {number} left - x of the left edge.
 * @param {number} right - x of the right edge.
 * @returns {(value: number) => number} the mapping.
 */
export const linear = (low, high, left, right) => (value) =>
  left + ((value - low) / (high - low)) * (right - left);

/**
 * Gives every row of the list its vertical centre.
 * @param {number} top - y where the first row starts.
 * @param {number} height - the height of one row; a header is as tall.
 * @returns {{ header?: string, site?: string, label?: string, y: number }[]} the rows with their y.
 */
export function placeRows(top, height) {
  return ROWS.map((row, index) => ({ ...row, y: top + index * height + height / 2 }));
}

/**
 * The labels of the rows, and a thin rule over each header.
 * @param {{ header?: string, label?: string, y: number }[]} rows - from placeRows.
 * @param {number} height - the row height used for placeRows.
 * @returns {string[]} the elements.
 */
export function rowLabels(rows, height) {
  return rows.flatMap((row) =>
    row.header
      ? [
          element("line", {
            x1: 16,
            y1: row.y - height / 2 + 1,
            x2: 362,
            y2: row.y - height / 2 + 1,
            stroke: colours.grid,
          }),
          text(16, row.y + 5, row.header, { "font-size": 13, "font-weight": 700 }),
        ]
      : [text(28, row.y + 4.5, row.label, { "font-size": 13 })],
  );
}

/**
 * The three runs' markers of one row.
 * @param {(value: number) => number} scale - value to x.
 * @param {number} y - the row's centre.
 * @param {number[]} values - the first, second and third run.
 * @returns {string[]} the markers.
 */
export const runMarkers = (scale, y, values) =>
  values.map((value, run) => marker(run, scale(value), y + OFFSETS[run]));
