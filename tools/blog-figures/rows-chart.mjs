/**
 * The rows chart: how many rows the explorer's synthetic objects keep after the
 * voxels and after each pooling level, read from their committed bundles.
 */
import { colours, count, element, svgDocument, text } from "./svg.mjs";

/** A recessive horizontal grid line with its label on the left. */
const gridLine = (y, x1, x2, label) => [
  element("line", { x1, y1: y, x2, y2: y, stroke: colours.grid }),
  text(x1 - 8, y + 5, label, { "font-size": 13, fill: colours.muted, "text-anchor": "end" }),
];

/**
 * Names each line at its end, pushed apart so close end values never overlap.
 * @param {{ name: string, rows: number[] }[]} objects - the lines, in series order.
 * @param {(rows: number) => number} y - the chart's vertical scale.
 * @param {number} x - where the labels start.
 * @returns {string[]} a swatch and a label per line.
 */
function endLabels(objects, y, x) {
  const labels = objects
    .map(({ name, rows }, k) => ({
      words: `${name} ${count(rows.at(-1))}`,
      at: y(rows.at(-1)),
      hue: colours.series[k],
    }))
    .sort((a, b) => a.at - b.at);
  labels.forEach((label, i) => {
    if (i > 0) label.at = Math.max(label.at, labels[i - 1].at + 17);
  });
  return labels.flatMap(({ words, at, hue }) => [
    element("circle", { cx: x, cy: at, r: 4.5, fill: hue }),
    text(x + 10, at + 5, words, { "font-size": 13 }),
  ]);
}

/**
 * Rows per stage for each synthetic object, on a log scale so the late levels stay readable.
 * @param {{ name: string, rows: number[] }[]} objects - input points, then rows after the voxels
 *   and after each pooling level.
 * @returns {string} the SVG.
 */
export function rowsChart(objects) {
  const stages = ["input", "1 cm", "2 cm", "4 cm", "8 cm", "16 cm"];
  const left = 64;
  const right = 400;
  const top = 24;
  const bottom = 250;
  const y = (rows) => bottom - ((Math.log10(rows) - 2) / (Math.log10(2500) - 2)) * (bottom - top);
  const x = (i) => left + (i * (right - left)) / (stages.length - 1);
  const body = [100, 200, 500, 1000, 2000].flatMap((rows) => gridLine(y(rows), left, right, count(rows)));
  stages.forEach((stage, i) =>
    body.push(text(x(i), bottom + 22, stage, { "font-size": 13, "text-anchor": "middle" })),
  );
  body.push(
    text((left + right) / 2, bottom + 44, "voxels, then the cube size of each pooling level", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "middle",
    }),
  );
  objects.forEach(({ name, rows }, k) => {
    const hue = colours.series[k];
    body.push(
      element("polyline", {
        points: rows.map((r, i) => `${x(i)},${y(r)}`).join(" "),
        fill: "none",
        stroke: hue,
        "stroke-width": 2,
      }),
    );
    rows.forEach((r, i) =>
      body.push(
        element("circle", {
          cx: x(i),
          cy: y(r),
          r: 4.5,
          fill: hue,
          stroke: colours.surface,
          "stroke-width": 2,
        }),
      ),
    );
  });
  body.push(...endLabels(objects, y, right + 16));
  body.push(text(left - 50, top - 8, "rows (log scale)", { "font-size": 13, fill: colours.muted }));
  const summary = objects.map(({ name, rows }) => `${name}: ${rows.map(count).join(", ")}`).join("; ");
  return svgDocument(
    {
      width: 500,
      height: 310,
      title: "Rows left after the voxels and each pooling level",
      description: `Rows of the three synthetic objects at each stage (input, 1 cm voxels, then pooling at 2, 4, 8 and 16 cm). ${summary}.`,
    },
    body,
  );
}
