/**
 * The "worth of surface directions" figure of part 3: accuracy with real surface directions minus
 * accuracy with shuffled ones, on untouched scans and with half the points removed, three training
 * runs each, with paired 95 % intervals as whiskers and a zero line. Drawn from part-3-inputs.json.
 */
import { grid, marker, minus, PLOT_RIGHT, PLOT_LEFT, runLabel, scaleX, WIDTH } from "./dot-plot.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const TOP = 78;
const HEADER = 26;
const LINE = 40;
const GROUP = HEADER + 3 * LINE + 12;
const GROUPS = [
  { key: "untouched", label: "Untouched scans" },
  { key: "half_points", label: "Half the points removed" },
];

/** "+0.4 points [−1.1, 1.9]" becomes "+0.4 [−1.1, 1.9]". */
const shortText = (entry) => entry.text.replace(" points", "");

/**
 * @param {{ directions_worth: object }} inputs - the whole part-3-inputs.json.
 * @returns {string} the SVG.
 */
export function directionsWorthFigure({ directions_worth: worth }) {
  const scale = scaleX(-2, 10);
  const bottom = TOP + GROUPS.length * GROUP - 8;
  const body = [
    text(16, 22, "What real surface directions are worth", { "font-size": 14, fill: colours.muted }),
    text(16, 40, "accuracy points, with the 95 % interval", { "font-size": 13, fill: colours.muted }),
    ...grid(scale, [-2, 0, 2, 4, 6, 8, 10], TOP - 8, bottom, (value) => minus(value)),
    element("line", {
      x1: scale(0),
      y1: TOP - 14,
      x2: scale(0),
      y2: bottom,
      stroke: colours.text,
      "stroke-width": 1.5,
    }),
    text(scale(0) + 5, TOP - 20, "zero: no gain", { "font-size": 13, "font-weight": 700 }),
  ];
  const summary = [];
  GROUPS.forEach((group, index) => {
    const top = TOP + index * GROUP;
    body.push(
      element("rect", {
        x: 10,
        y: top + 1,
        width: group.label.length * 8 + 12,
        height: 20,
        fill: colours.surface,
      }),
      text(16, top + 14, group.label, { "font-size": 14, "font-weight": 700 }),
    );
    worth[group.key].forEach((entry, run) => {
      const y = top + HEADER + run * LINE + 22;
      const x = scale(entry.value);
      const label = shortText(entry);
      const half = label.length * 3.4;
      const labelX = Math.min(Math.max(x, PLOT_LEFT - 2 + half), WIDTH - 6 - half);
      body.push(
        ...runLabel(run, y),
        element("line", {
          x1: scale(entry.low),
          y1: y,
          x2: scale(entry.high),
          y2: y,
          stroke: colours.series[run],
          "stroke-width": 2,
        }),
        element("line", {
          x1: scale(entry.low),
          y1: y - 5,
          x2: scale(entry.low),
          y2: y + 5,
          stroke: colours.series[run],
          "stroke-width": 2,
        }),
        element("line", {
          x1: scale(entry.high),
          y1: y - 5,
          x2: scale(entry.high),
          y2: y + 5,
          stroke: colours.series[run],
          "stroke-width": 2,
        }),
        marker(run, x, y),
        text(labelX, y - 10, label, {
          "font-size": 13,
          "font-weight": 700,
          "text-anchor": "middle",
          stroke: colours.surface,
          "stroke-width": 4,
          "paint-order": "stroke",
        }),
      );
    });
    summary.push(`${group.label}: ${worth[group.key].map((entry) => entry.text).join("; ")}`);
  });
  body.push(
    text(PLOT_RIGHT, bottom + 38, "accuracy points", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "end",
    }),
  );
  return svgDocument(
    {
      width: WIDTH,
      height: bottom + 48,
      title: "Surface directions are worth more when the layout is damaged",
      description: `Accuracy with real surface directions minus accuracy with shuffled ones, first, second and third training run. ${summary.join(". ")}. With half the points removed all three gains are larger and their intervals exclude zero; on untouched scans the first run's interval includes zero.`,
    },
    body,
  );
}
