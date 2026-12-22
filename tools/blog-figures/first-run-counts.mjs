/**
 * The credit-by-zone dot chart of part 3. It keeps the three runs, since that is where
 * they part: the first run is the main dot, the other two are small ticks on the same row. Drawn from
 * part-3-inputs-swap.json.
 */
import { HALO } from "./class-dots.mjs";
import { grid, marker, PLOT_RIGHT, scaleX, WIDTH } from "./dot-plot.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const FIRST_RUN = 0;

/** The page says "background", never "surroundings"; the shared inputs keep their old labels. */
const reword = (label) =>
  label.replace(/^surroundings$/, "background").replace("with surroundings", "background kept");

const GROUPS = [
  { title: "Above average in every run", test: (values) => values.every((value) => value > 1) },
  { title: "Below average in every run", test: (values) => values.every((value) => value < 1) },
  { title: "Changes side between runs", test: () => true },
];

/**
 * For each zone of a chair, its credit share over its point share (median over chairs) against 1,
 * the average credit per point. Zones sit in groups that a stated rule decides: above 1 in every run, below 1 in
 * every run, or changing side.
 * @param {{ zones: { label: string, values: number[], texts: string[] }[] }} inputs - the whole part-3-inputs-swap.json.
 * @returns {string} the SVG.
 */
export function leadRunZonesFigure({ zones }) {
  const scale = scaleX(0, 2);
  const top0 = 40;
  const header = 26;
  const row = 25;
  const gap = 8;
  const groups = GROUPS.map((group) => ({
    title: group.title,
    members: zones.filter((zone) => GROUPS.find((candidate) => candidate.test(zone.values)) === group),
  })).filter((group) => group.members.length > 0);
  for (const group of groups) group.members.sort((a, b) => b.values[FIRST_RUN] - a.values[FIRST_RUN]);
  const bottom = top0 + groups.length * (header + gap) + zones.length * row - gap;
  const body = [
    text(scale(1), 18, "1: the average", { "font-size": 13, "font-weight": 700, "text-anchor": "middle" }),
    ...grid(scale, [0, 0.5, 1, 1.5, 2], top0 - 4, bottom, String),
    element("line", {
      x1: scale(1),
      y1: 24,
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
  let top = top0;
  for (const group of groups) {
    body.push(
      element("rect", { x: 0, y: top + 2, width: WIDTH, height: 21, fill: colours.faint }),
      text(16, top + 17, group.title, { "font-size": 13, "font-weight": 700 }),
    );
    top += header;
    for (const zone of group.members) {
      const y = top + row / 2;
      const [lead, ...others] = zone.values;
      body.push(
        text(16, y + 4.5, reword(zone.label), { "font-size": 13, ...HALO }),
        ...others.map((value) =>
          element("line", {
            x1: scale(value),
            y1: y - 7,
            x2: scale(value),
            y2: y + 7,
            stroke: colours.muted,
            "stroke-width": 2,
          }),
        ),
        marker(FIRST_RUN, scale(lead), y),
      );
      lines.push(
        `${reword(zone.label)} ${zone.texts[FIRST_RUN]} (other runs ${zone.texts.slice(1).join(" and ")})`,
      );
      top += row;
    }
    top += gap;
  }
  return svgDocument(
    {
      width: WIDTH,
      height: bottom + 48,
      title: "Which parts of a chair get more credit than their share of the points",
      description: `Per zone of a chair, the median credit share divided by the point share, against 1, the average credit per point: a dot for the first training run, a tick for each of the other two. ${groups.map((group) => `${group.title}: ${group.members.map((member) => reword(member.label)).join(", ")}`).join(". ")}. Values: ${lines.join("; ")}.`,
    },
    body,
  );
}
