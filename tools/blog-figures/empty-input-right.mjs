/**
 * The "how often the empty input is right" figure of part 4: accuracy on the emptied input in each
 * training run, against the accuracy of always answering the commonest class and the accuracy on
 * real scans. Drawn from part-4-inputs.json.
 */
import { HALO } from "./class-dots.mjs";
import { grid, marker, PLOT_LEFT, PLOT_RIGHT, runLabel, scaleX } from "./dot-plot.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const TOP = 84;
const ROW = 36;

/**
 * @param {{ empty_input: object }} inputs - the whole part-4-inputs.json.
 * @returns {string} the SVG.
 */
export function emptyInputRightFigure({ empty_input: empty }) {
  const scale = scaleX(0, 100);
  const bottom = TOP + 3 * ROW;
  const commonest = empty.most_frequent_class_answer;
  const real = empty.real_accuracy.values[0];
  const body = [
    text(16, 22, "Accuracy, out of 581 test objects", { "font-size": 14, fill: colours.muted }),
    ...grid(scale, [0, 25, 50, 75, 100], TOP - 8, bottom, (value) => `${value}`),
    element("line", {
      x1: scale(commonest.value),
      y1: 34,
      x2: scale(commonest.value),
      y2: bottom,
      stroke: colours.text,
      "stroke-width": 1.5,
    }),
    text(scale(commonest.value) + 5, 44, `always "chair": ${commonest.text}`, {
      "font-size": 13,
      "font-weight": 700,
    }),
    element("line", {
      x1: scale(real),
      y1: 52,
      x2: scale(real),
      y2: bottom,
      stroke: colours.text,
      "stroke-width": 1.5,
    }),
    text(scale(real) - 6, 62, `real scans: ${empty.real_accuracy.texts[0]}`, {
      "font-size": 13,
      "font-weight": 700,
      "text-anchor": "end",
    }),
    text(PLOT_RIGHT, bottom + 38, "% right", { "font-size": 13, fill: colours.muted, "text-anchor": "end" }),
  ];
  empty.accuracy.values.forEach((value, run) => {
    const y = TOP + run * ROW + ROW / 2;
    body.push(
      ...runLabel(run, y),
      element("line", {
        x1: PLOT_LEFT,
        y1: y,
        x2: scale(value),
        y2: y,
        stroke: colours.series[run],
        "stroke-width": 1.5,
      }),
      marker(run, scale(value), y),
      text(scale(value) + 11, y + 4.5, empty.accuracy.texts[run], {
        "font-size": 13,
        "font-weight": 700,
        ...HALO,
      }),
    );
  });
  return svgDocument(
    {
      width: 380,
      height: bottom + 48,
      title: "The empty input is right far more often than a guess",
      description: `Accuracy on the emptied input: ${empty.accuracy.texts.join(", ")} in the first, second and third training run. Always answering the commonest class gets ${commonest.text}; real scans get ${empty.real_accuracy.texts[0]}.`,
    },
    body,
  );
}
