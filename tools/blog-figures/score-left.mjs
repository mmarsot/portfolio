/**
 * The "score left to hand out" figure of part 4: per class, the share of the class score that
 * lies between the empty input and the real input (median over the objects the run gets right),
 * one marker per training run on a common axis from -20 % to 140 %. Classes sit in groups that a
 * stated rule decides, so the figure shows what holds in every run and what changes. Drawn from
 * part-4-inputs.json.
 */
import { HALO, runDots, runLegend } from "./class-dots.mjs";
import { grid, minus, PLOT_RIGHT, scaleX, WIDTH } from "./dot-plot.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const TOP = 92;
const HEADER = 26;
const ROW = 25;
const GAP = 8;

/** Groups in drawing order; the first whose test a class passes is its group. */
const GROUPS = [
  { title: "Close to nothing left, in every run", test: (v) => v.every((x) => Math.abs(x) <= 10) },
  { title: "95 % or more left, in every run", test: (v) => v.every((x) => x >= 95) },
  { title: "Changes with the run (40 points or more)", test: (v) => Math.max(...v) - Math.min(...v) >= 40 },
  { title: "In between", test: () => true },
];

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * Splits classes into the groups above and orders each group by its mean share.
 * @param {{ name: string, share_left: number[] }[]} classes - the 15 classes.
 * @returns {{ title: string, members: object[] }[]} the groups, empty ones dropped.
 */
export function groupClasses(classes) {
  const groups = GROUPS.map((group) => ({ title: group.title, members: [] }));
  for (const entry of classes) {
    groups[GROUPS.findIndex((group) => group.test(entry.share_left))].members.push(entry);
  }
  for (const group of groups) group.members.sort((a, b) => mean(a.share_left) - mean(b.share_left));
  return groups.filter((group) => group.members.length > 0);
}

/**
 * @param {{ classes: object[] }} inputs - the whole part-4-inputs.json.
 * @returns {string} the SVG.
 */
export function scoreLeftFigure({ classes }) {
  const scale = scaleX(-20, 140);
  const groups = groupClasses(classes);
  const rows = classes.length;
  const bottom = TOP + groups.length * (HEADER + GAP) + rows * ROW - GAP;
  const body = [
    text(16, 22, "Share of the class score left to hand out", { "font-size": 14, fill: colours.muted }),
    ...runLegend(44),
    text(scale(0), 70, "0: nothing left", { "font-size": 13, "font-weight": 700, "text-anchor": "middle" }),
    text(PLOT_RIGHT, 84, "100 %: all of it", { "font-size": 13, "font-weight": 700, "text-anchor": "end" }),
    ...grid(scale, [0, 50, 100], TOP - 4, bottom, (value) => minus(value)),
    element("line", {
      x1: scale(0),
      y1: 76,
      x2: scale(0),
      y2: bottom,
      stroke: colours.text,
      "stroke-width": 1.5,
    }),
    element("line", {
      x1: scale(100),
      y1: 90,
      x2: scale(100),
      y2: bottom,
      stroke: colours.text,
      "stroke-width": 1.5,
    }),
    text(PLOT_RIGHT, bottom + 38, "% of the class score", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "end",
    }),
  ];
  const lines = [];
  let top = TOP;
  for (const group of groups) {
    body.push(
      element("rect", { x: 0, y: top + 2, width: WIDTH, height: 21, fill: colours.faint }),
      text(16, top + 17, group.title, { "font-size": 13, "font-weight": 700 }),
    );
    top += HEADER;
    for (const entry of group.members) {
      const y = top + ROW / 2;
      body.push(
        text(16, y + 4.5, entry.name, { "font-size": 13, ...HALO }),
        ...runDots({ scale, y, values: entry.share_left }),
      );
      lines.push(`${entry.name} ${entry.share_texts.join(", ")}`);
      top += ROW;
    }
    top += GAP;
  }
  return svgDocument(
    {
      width: WIDTH,
      height: bottom + 48,
      title: "How much of the class score is left for the method to hand out",
      description: `Per class, the median share of the class score between the empty input and the real input, over the objects each run gets right, in the first, second and third training run. Axis from -20 to 140 per cent. ${groups.map((group) => `${group.title}: ${group.members.map((m) => m.name).join(", ")}`).join(". ")}. Values: ${lines.join("; ")}.`,
    },
    body,
  );
}
