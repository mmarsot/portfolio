/**
 * The toy example of the "Model quantization" post: two weights rounded to whole numbers, plainly
 * and by GPTQ, with the output each gives. The numbers are made up and worked out here, so the
 * drawing cannot disagree with its own arithmetic.
 */
import { colours, element, svgDocument, text } from "./svg.mjs";

const WIDTH = 380;
const COLUMNS = [152, 240, 324];
const BOX = { width: 52, height: 30 };
const quiet = { "font-size": 13, fill: colours.muted };
const WEIGHT = 1.4;

/** The worked example: both inputs are 1, so an output is the sum of its two weights. */
export function workedExample() {
  const first = Math.round(WEIGHT);
  const missing = WEIGHT - first;
  const raised = WEIGHT + missing;
  const second = Math.round(raised);
  const exact = 2 * WEIGHT;
  return { exact, plain: 2 * first, first, missing, raised, second, output: first + second };
}

/** A number as the figure prints it: one decimal, none for a whole number. */
const print = (value) => String(Number(value.toFixed(1)));

/** A weight in its box: filled once rounded, outlined before. */
function weightBox(column, top, value, rounded) {
  const x = COLUMNS[column];
  return [
    element("rect", {
      x,
      y: top,
      ...BOX,
      rx: 6,
      fill: rounded ? colours.muted : colours.surface,
      stroke: colours.muted,
      "stroke-width": 1.5,
    }),
    text(x + BOX.width / 2, top + 20, print(value), {
      "text-anchor": "middle",
      "font-weight": 700,
      fill: rounded ? colours.surface : colours.text,
    }),
  ];
}

/** One line of the example: its label, two weights and, when it is complete, the output. */
function line(top, label, weights, output, strong = false) {
  const middle = top + 20;
  const parts = [
    text(8, middle, label, strong ? { "font-weight": 700 } : { "font-size": 13 }),
    ...weights.flatMap(([value, rounded], column) => weightBox(column, top, value, rounded)),
  ];
  if (output === undefined) return parts;
  return [
    ...parts,
    text(222, middle, "+", { ...quiet, "text-anchor": "middle" }),
    text(308, middle, "=", { ...quiet, "text-anchor": "middle" }),
    text(COLUMNS[2] + 22, middle, print(output), {
      "font-size": 17,
      "font-weight": 700,
      "text-anchor": "middle",
    }),
  ];
}

/** @returns {string} the SVG. */
export function gptqExampleFigure() {
  const { exact, plain, first, missing, raised, second, output } = workedExample();
  const off = (value, top) =>
    text(COLUMNS[2] + 22, top + 41, `${print(Math.abs(value - exact))} off`, {
      ...quiet,
      "text-anchor": "middle",
    });
  const rule = (y) => element("line", { x1: 8, y1: y, x2: 372, y2: y, stroke: colours.grid });
  return svgDocument(
    {
      width: WIDTH,
      height: 326,
      title: "Two weights rounded to whole numbers, plainly and by GPTQ",
      description: `Both inputs are 1. Exact: ${print(WEIGHT)} + ${print(WEIGHT)} = ${print(exact)}. Plain rounding: ${first} + ${first} = ${plain}, ${print(exact - plain)} off. GPTQ rounds the first weight to ${first}, adds the missing ${print(missing)} to the second, which becomes ${print(raised)}, and rounds it to ${second}: ${first} + ${second} = ${output}, ${print(output - exact)} off.`,
    },
    [
      text(COLUMNS[0] + 26, 18, "weight 1", { ...quiet, "text-anchor": "middle" }),
      text(COLUMNS[1] + 26, 18, "weight 2", { ...quiet, "text-anchor": "middle" }),
      text(COLUMNS[2] + 22, 18, "output", { ...quiet, "text-anchor": "middle" }),
      ...line(
        30,
        "Exact",
        [
          [WEIGHT, false],
          [WEIGHT, false],
        ],
        exact,
        true,
      ),
      rule(72),
      ...line(
        84,
        "Plain rounding",
        [
          [first, true],
          [first, true],
        ],
        plain,
        true,
      ),
      off(plain, 84),
      rule(138),
      text(8, 162, "GPTQ", { "font-weight": 700 }),
      ...line(172, "Round the first", [
        [first, true],
        [WEIGHT, false],
      ]),
      ...line(216, `Pass on the ${print(missing)}`, [
        [first, true],
        [raised, false],
      ]),
      element("path", {
        d: "M208 231 H232 M226 225 L233 231 L226 237",
        fill: "none",
        stroke: colours.text,
        "stroke-width": 2,
      }),
      ...line(
        260,
        "Round the second",
        [
          [first, true],
          [second, true],
        ],
        output,
      ),
      off(output, 260),
    ],
  );
}
