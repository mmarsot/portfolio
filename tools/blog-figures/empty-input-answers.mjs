/**
 * The "what the empty input is called" figure of part 4: for each of the 15 classes, how many of
 * the 581 test objects the network answers with that class when every row is emptied, one marker
 * per training run, with the class's true count as a reference tick. Classes are ordered by the
 * first run. Drawn from part-4-inputs.json.
 */
import { HALO, runDots, runLegend } from "./class-dots.mjs";
import { grid, PLOT_LEFT, PLOT_RIGHT, scaleX, WIDTH } from "./dot-plot.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const TOP = 92;
const ROW = 27;
const AXIS_MAX = 200;
/** The classes that swallow most of the answers; shaded in the figure. */
const SWALLOWERS = 4;

/**
 * @param {{ classes: object[], test_objects: number }} inputs - the whole part-4-inputs.json.
 * @returns {string} the SVG.
 */
export function emptyInputAnswersFigure({ classes, test_objects: total }) {
  const ordered = [...classes].sort((a, b) => b.called[0] - a.called[0]);
  const scale = scaleX(0, AXIS_MAX);
  const bottom = TOP + ordered.length * ROW;
  const body = [
    text(16, 22, `Answers on the empty input, out of ${total}`, { "font-size": 14, fill: colours.muted }),
    ...runLegend(44),
    element("line", { x1: 16, y1: 66, x2: 16, y2: 78, stroke: colours.text, "stroke-width": 2.5 }),
    text(30, 76, "objects of that class in the test set", { "font-size": 13 }),
    element("rect", { x: 0, y: TOP, width: WIDTH, height: SWALLOWERS * ROW, fill: colours.faint }),
    ...grid(scale, [0, 50, 100, 150, 200], TOP, bottom),
    text(PLOT_RIGHT, bottom + 38, "times the class is the answer", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "end",
    }),
    ...["the shaded rows are the", "four classes that swallow", "most of the answers"].map((line, index) =>
      text(PLOT_RIGHT, TOP + (SWALLOWERS + 5) * ROW + index * 17, line, {
        "font-size": 13,
        "font-weight": 700,
        "text-anchor": "end",
      }),
    ),
  ];
  const lines = [];
  ordered.forEach((entry, index) => {
    const y = TOP + index * ROW + ROW / 2;
    body.push(
      text(16, y + 4.5, entry.name, { "font-size": 13, ...HALO }),
      element("line", {
        x1: scale(entry.true_count),
        y1: y - 11,
        x2: scale(entry.true_count),
        y2: y + 11,
        stroke: colours.text,
        "stroke-width": 2.5,
      }),
      ...runDots({ scale, y, values: entry.called }),
    );
    lines.push(`${entry.name} ${entry.called.join(", ")} (true count ${entry.true_count})`);
  });
  return svgDocument(
    {
      width: WIDTH,
      height: bottom + 48,
      title: "What the network answers when every row is emptied",
      description: `How many of ${total} test objects the network calls each class when every row is emptied, in the first, second and third training run, with the class's true count: ${lines.join("; ")}. Cabinet, table, box and shelf take most of the answers.`,
    },
    body,
  );
}
