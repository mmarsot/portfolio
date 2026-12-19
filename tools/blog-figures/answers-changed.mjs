/**
 * The "answers that change" figure of part 3: for five edits to the input, how many of the 581
 * test answers change, one marker per training run, on a common axis. Drawn from
 * part-3-inputs.json; the printed counts are the registry's own text.
 */
import { grid, marker, PLOT_RIGHT, PLOT_LEFT, runLabel, scaleX, WIDTH } from "./dot-plot.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const TOP = 44;
const HEADER = 26;
const LINE = 21;
const GROUP = HEADER + 3 * LINE + 10;
const AXIS_MAX = 35;
/** The first two edits keep every filled cell and every surface direction; the figure says so. */
const NEARLY_NONE = 2;

/** "23.6 of 581" becomes "23.6". */
const countOf = (entry) => entry.text.replace(" of 581", "");

/**
 * @param {{ answers_changed: object[], test_objects: number }} inputs - the whole part-3-inputs.json.
 * @returns {string} the SVG.
 */
export function answersChangedFigure({ answers_changed: edits, test_objects: total }) {
  const scale = scaleX(0, AXIS_MAX);
  const bottom = TOP + edits.length * GROUP - 8;
  const body = [
    text(16, 22, `Answers that change, out of ${total} test objects`, {
      "font-size": 14,
      fill: colours.muted,
    }),
    element("rect", {
      x: 0,
      y: TOP - 6,
      width: WIDTH,
      height: NEARLY_NONE * GROUP - 4,
      fill: colours.faint,
    }),
    ...grid(scale, [0, 10, 20, 30], TOP - 6, bottom, String),
    text(PLOT_RIGHT, bottom + 38, "answers that change", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "end",
    }),
  ];
  edits.forEach((edit, index) => {
    const top = TOP + index * GROUP;
    body.push(text(16, top + 14, edit.label, { "font-size": 14, "font-weight": 700 }));
    if (index < NEARLY_NONE) {
      body.push(
        text(PLOT_RIGHT, top + 14, "next to nothing", {
          "font-size": 13,
          "font-weight": 700,
          "text-anchor": "end",
        }),
      );
    }
    edit.runs.forEach((entry, run) => {
      const y = top + HEADER + run * LINE + 6;
      const x = scale(entry.value);
      body.push(
        ...runLabel(run, y),
        element("line", {
          x1: PLOT_LEFT,
          y1: y,
          x2: x,
          y2: y,
          stroke: colours.series[run],
          "stroke-width": 1.5,
        }),
        marker(run, x, y),
        text(x + 11, y + 4.5, countOf(entry), { "font-size": 13, "font-weight": 700 }),
      );
    });
  });
  const lines = edits.map((edit) => `${edit.label}: ${edit.runs.map(countOf).join(", ")}`).join("; ");
  return svgDocument(
    {
      width: WIDTH,
      height: bottom + 48,
      title: "Answers that change under five edits to the input",
      description: `Of ${total} test answers, how many change in the first, second and third training run. ${lines}. Moving points inside their cells changes at most 4 answers; scrambling the surface directions changes 19 to 32.`,
    },
    body,
  );
}
