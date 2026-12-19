/**
 * The "credit by zone" figure of part 4: for each zone of a chair, its share of the credit divided
 * by its share of the points (median over chairs), three training runs, against the line at 1,
 * "its fair share". Zones sit in groups that a stated rule decides: above 1 in every run, below 1
 * in every run, or changing side. Drawn from part-4-inputs-swap.json.
 */
import { HALO, runDots, runLegend } from "./class-dots.mjs";
import { grid, PLOT_RIGHT, scaleX, WIDTH } from "./dot-plot.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const TOP = 96;
const HEADER = 26;
const ROW = 25;
const GAP = 8;
const GROUPS = [
  { title: "Above its fair share in every run", test: (v) => v.every((x) => x > 1) },
  { title: "Below its fair share in every run", test: (v) => v.every((x) => x < 1) },
  { title: "Changes side between runs", test: () => true },
];

/**
 * @param {{ zones: { label: string, values: number[], texts: string[] }[] }} inputs - the whole part-4-inputs-swap.json.
 * @returns {string} the SVG.
 */
export function creditByZoneFigure({ zones }) {
  const scale = scaleX(0, 2);
  const groups = GROUPS.map((group) => ({
    title: group.title,
    members: zones.filter((zone) => GROUPS.find((candidate) => candidate.test(zone.values)) === group),
  })).filter((group) => group.members.length > 0);
  for (const group of groups) {
    group.members.sort((a, b) => Math.min(...b.values) - Math.min(...a.values));
  }
  const bottom = TOP + groups.length * (HEADER + GAP) + zones.length * ROW - GAP;
  const body = [
    text(16, 22, "Credit share divided by point share", { "font-size": 14, fill: colours.muted }),
    ...runLegend(44),
    text(scale(1), 70, "1: its fair share", { "font-size": 13, "font-weight": 700, "text-anchor": "middle" }),
    ...grid(scale, [0, 0.5, 1, 1.5, 2], TOP - 4, bottom, (value) => String(value)),
    element("line", {
      x1: scale(1),
      y1: 76,
      x2: scale(1),
      y2: bottom,
      stroke: colours.text,
      "stroke-width": 1.5,
    }),
    text(PLOT_RIGHT, bottom + 38, "times its share of the points", {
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
    for (const zone of group.members) {
      const y = top + ROW / 2;
      body.push(
        text(16, y + 4.5, zone.label, { "font-size": 13, ...HALO }),
        ...runDots({ scale, y, values: zone.values }),
      );
      lines.push(`${zone.label} ${zone.texts.join(", ")}`);
      top += ROW;
    }
    top += GAP;
  }
  return svgDocument(
    {
      width: WIDTH,
      height: bottom + 48,
      title: "Which parts of a chair get more credit than their share of the points",
      description: `Per zone of a chair, the median credit share divided by the point share, in the first, second and third training run, against 1, its fair share. ${groups.map((group) => `${group.title}: ${group.members.map((m) => m.label).join(", ")}`).join(". ")}. Values: ${lines.join("; ")}.`,
    },
    body,
  );
}
