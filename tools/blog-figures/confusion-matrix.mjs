/**
 * The confusion-matrix figure of part 2: the first training run's 15 x 15 counts (rows are the
 * true class, columns the answer), with, for each class, how many test objects it has and its
 * accuracy in each of the three training runs. The diagonal (right answers) is drawn quietly so the
 * mistakes stand out. Drawn from part-2-checks.json.
 */
import { colours, element, svgDocument, text } from "./svg.mjs";

const CELL = 27;
const MATRIX_LEFT = 98;
const MATRIX_TOP = 92;
const SUPPORT_X = MATRIX_LEFT + 15 * CELL + 40;
const DOTS_LEFT = SUPPORT_X + 50;
const DOTS_WIDTH = 150;
const WIDTH = DOTS_LEFT + DOTS_WIDTH + 52;
const LOW = 50;

/**
 * @param {{ confusion: object }} checks - the whole part-2-checks.json.
 * @returns {string} the SVG.
 */
export function confusionMatrixFigure({ confusion }) {
  const { classes, matrix, test_objects_per_class: support, accuracy_per_class_by_run: accuracy } = confusion;
  const size = classes.length;
  const worst = Math.max(...matrix.flatMap((row, r) => row.filter((_, c) => c !== r)));
  const body = [
    text(MATRIX_LEFT, 20, "Answer given by the network", { "font-size": 14, "font-weight": 700 }),
    text(14, MATRIX_TOP + (size * CELL) / 2, "True class", {
      "font-size": 14,
      "font-weight": 700,
      "text-anchor": "middle",
      transform: `rotate(-90 14 ${MATRIX_TOP + (size * CELL) / 2})`,
    }),
  ];
  classes.forEach((name, index) => {
    const x = MATRIX_LEFT + index * CELL + CELL / 2 + 4;
    body.push(
      text(x, MATRIX_TOP - 8, name, { "font-size": 13, transform: `rotate(-90 ${x} ${MATRIX_TOP - 8})` }),
      text(MATRIX_LEFT - 8, MATRIX_TOP + index * CELL + CELL / 2 + 5, name, {
        "font-size": 13,
        "text-anchor": "end",
      }),
    );
  });
  body.push(
    element("rect", {
      x: MATRIX_LEFT,
      y: MATRIX_TOP,
      width: size * CELL,
      height: size * CELL,
      fill: colours.surface,
      stroke: colours.grid,
    }),
  );
  matrix.forEach((row, r) =>
    row.forEach((value, c) => {
      if (value === 0) return;
      const x = MATRIX_LEFT + c * CELL;
      const y = MATRIX_TOP + r * CELL;
      const quiet = r === c;
      // Opacity rises with the count, and the number is printed too, so colour is never the only cue.
      const shade = quiet ? {} : { "fill-opacity": 0.3 + 0.6 * (value / worst) };
      body.push(
        element("rect", {
          x: x + 1,
          y: y + 1,
          width: CELL - 2,
          height: CELL - 2,
          rx: 3,
          fill: quiet ? colours.faint : colours.series[1],
          ...shade,
        }),
        text(x + CELL / 2, y + CELL / 2 + 5, String(value), {
          "font-size": quiet ? 12 : 14,
          "font-weight": quiet ? 400 : 700,
          "text-anchor": "middle",
          fill: quiet ? colours.muted : colours.text,
        }),
      );
    }),
  );
  body.push(...rightPanel(classes, support, accuracy));
  const noteY = MATRIX_TOP + size * CELL + 24;
  body.push(
    text(MATRIX_LEFT, noteY, "Grey: right answers. Coral: mistakes, darker when there are more.", {
      "font-size": 13,
      fill: colours.muted,
    }),
    text(MATRIX_LEFT, noteY + 18, "Blank: none. Dots to the right: accuracy of each class.", {
      "font-size": 13,
      fill: colours.muted,
    }),
  );
  const pairs = classes
    .flatMap((a, r) => classes.map((b, c) => ({ a, b, value: matrix[r][c], r, c })))
    .filter(({ r, c, value }) => r !== c && value === worst);
  return svgDocument(
    {
      width: WIDTH,
      height: noteY + 28,
      title: "Confusion matrix of the first training run, with per-class accuracy of all three",
      description: `A ${size} by ${size} grid of test counts: rows are the true class, columns the answer, first training run. The largest off-diagonal count is ${worst} (${pairs.map(({ a, b }) => `${a} taken for ${b}`).join("; ")}). Beside it, for each class, the number of test objects and its accuracy in the three training runs on a ${LOW} to 100 % axis.`,
    },
    body,
  );
}

/**
 * The columns right of the matrix: test objects per class, then one dot per training run.
 * @param {string[]} classes - class names in row order.
 * @param {number[]} support - test objects per class.
 * @param {number[][]} accuracy - per run, accuracy per class, between 0 and 1.
 * @returns {string[]} SVG elements.
 */
function rightPanel(classes, support, accuracy) {
  const x = (share) => DOTS_LEFT + ((share * 100 - LOW) / (100 - LOW)) * DOTS_WIDTH;
  const bottom = MATRIX_TOP + classes.length * CELL;
  const body = [
    text(SUPPORT_X, MATRIX_TOP - 36, "test", {
      "font-size": 13,
      "font-weight": 700,
      "text-anchor": "middle",
    }),
    text(SUPPORT_X, MATRIX_TOP - 20, "objects", {
      "font-size": 13,
      "font-weight": 700,
      "text-anchor": "middle",
    }),
    text(DOTS_LEFT, MATRIX_TOP - 54, "Accuracy of each class", { "font-size": 13, "font-weight": 700 }),
    element("circle", { cx: DOTS_LEFT + 6, cy: MATRIX_TOP - 36, r: 5, fill: colours.kept }),
    text(DOTS_LEFT + 16, MATRIX_TOP - 31, "first run", { "font-size": 13 }),
    element("circle", {
      cx: DOTS_LEFT + 6,
      cy: MATRIX_TOP - 18,
      r: 4,
      fill: colours.surface,
      stroke: colours.kept,
      "stroke-width": 2,
    }),
    text(DOTS_LEFT + 16, MATRIX_TOP - 13, "other two runs", { "font-size": 13 }),
  ];
  for (const share of [0.5, 0.75, 1]) {
    body.push(
      element("line", { x1: x(share), y1: MATRIX_TOP, x2: x(share), y2: bottom, stroke: colours.grid }),
      text(x(share), bottom + 18, `${share * 100}${share === 1 ? " %" : ""}`, {
        "font-size": 12,
        fill: colours.muted,
        "text-anchor": "middle",
      }),
    );
  }
  classes.forEach((_, row) => {
    const y = MATRIX_TOP + row * CELL + CELL / 2;
    body.push(
      element("line", { x1: DOTS_LEFT, y1: y, x2: x(1), y2: y, stroke: colours.grid }),
      text(SUPPORT_X, y + 5, String(support[row]), { "font-size": 13, "text-anchor": "middle" }),
    );
    for (const run of [1, 2]) {
      body.push(
        element("circle", {
          cx: x(accuracy[run][row]),
          cy: y,
          r: 4,
          fill: colours.surface,
          stroke: colours.kept,
          "stroke-width": 2,
        }),
      );
    }
    body.push(
      element("circle", { cx: x(accuracy[0][row]), cy: y, r: 5, fill: colours.kept }),
      text(x(1) + 8, y + 5, `${Math.round(accuracy[0][row] * 100)} %`, {
        "font-size": 12,
        fill: colours.muted,
      }),
    );
  });
  return body;
}
