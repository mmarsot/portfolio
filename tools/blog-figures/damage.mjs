/**
 * The damage figure of part 3: accuracy on untouched scans, with 2 cm cells, with half the points
 * and with one side hidden, one marker per training run, with the drop in points
 * beside each. Drawn from part-3-inputs-scenes.json.
 */
import { grid, marker, PLOT_RIGHT, runLabel, scaleX, WIDTH } from "./dot-plot.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const TOP = 56;
const HEADER = 26;
const LINE = 21;
const GROUP = HEADER + 3 * LINE + 10;
const GROUPS = [
  { key: "coarse_cells", label: "2 cm cells" },
  { key: "half_points", label: "Half the points removed" },
  { key: "occlusion", label: "One side hidden (a fifth of the width)" },
];
const percentOf = (entry) => entry.text.replace(" %", "");
const dropOf = (entry) => `−${entry.text.replace(" points", "")}`;

/**
 * @param {{ damage: object }} inputs - the whole part-3-inputs-scenes.json.
 * @returns {string} the SVG.
 */
export function damageFigure({ damage }) {
  const scale = scaleX(80, 92);
  const rows = [{ label: "Untouched scans", accuracy: damage.untouched, drop: null }].concat(
    GROUPS.map((group) => ({ label: group.label, ...damage[group.key] })),
  );
  const bottom = TOP + rows.length * GROUP - 8;
  const body = [
    text(16, 22, "Accuracy on the 581 test objects", { "font-size": 14, fill: colours.muted }),
    ...grid(scale, [80, 84, 88, 92], TOP - 8, bottom, (value) => `${value} %`),
    element("line", {
      x1: scale(damage.untouched[0].value),
      y1: TOP - 14,
      x2: scale(damage.untouched[0].value),
      y2: bottom,
      stroke: colours.muted,
      "stroke-dasharray": "4 3",
    }),
    text(scale(damage.untouched[0].value) - 6, TOP - 20, "untouched", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "end",
    }),
  ];
  rows.forEach((row, index) => {
    const top = TOP + index * GROUP;
    body.push(text(16, top + 14, row.label, { "font-size": 14, "font-weight": 700 }));
    row.accuracy.forEach((entry, run) => {
      const y = top + HEADER + run * LINE + 6;
      const x = scale(entry.value);
      const words = row.drop ? `${percentOf(entry)}  (${dropOf(row.drop[run])})` : percentOf(entry);
      body.push(
        ...runLabel(run, y),
        marker(run, x, y),
        // A label that would run across the dashed "untouched" line goes to the left of its marker.
        row.drop && x + 11 + words.length * 7.5 < scale(damage.untouched[0].value) - 4
          ? text(x + 11, y + 4.5, words, { "font-size": 13, "font-weight": 700 })
          : text(x - 11, y + 4.5, words, { "font-size": 13, "font-weight": 700, "text-anchor": "end" }),
      );
    });
  });
  body.push(
    text(PLOT_RIGHT, bottom + 38, "axis starts at 80 %", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "end",
    }),
  );
  const summary = rows
    .map((row) => `${row.label}: ${row.accuracy.map((entry) => entry.text).join(", ")}`)
    .join("; ");
  return svgDocument(
    {
      width: WIDTH,
      height: bottom + 48,
      title: "Damage to the layout costs accuracy in every training run",
      description: `Accuracy of the first, second and third training run. ${summary}. Cells of 2 cm cost the most (6.2 to 7.4 points), then half the points (4.0 to 5.4), then a hidden side (2.4 to 3.3).`,
    },
    body,
  );
}
