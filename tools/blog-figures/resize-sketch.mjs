/**
 * The resizing sketch: a small and a large object, made-up outlines sampled
 * with a fixed seed, before and after each is scaled into a sphere of radius 1.
 */
import { colours, element, seededRandom, svgDocument, text } from "./svg.mjs";

/**
 * Points spread along a polyline, the way a scanner samples a surface outline.
 * @param {number[][]} polyline - vertices [x, y] in metres.
 * @param {number} total - number of points.
 * @param {() => number} random - the seeded generator.
 * @returns {number[][]} points [x, y].
 */
export function sampleOutline(polyline, total, random) {
  const segments = polyline.slice(1).map((end, i) => [polyline[i], end]);
  const lengths = segments.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
  const sum = lengths.reduce((a, b) => a + b, 0);
  return Array.from({ length: total }, () => {
    let along = random() * sum;
    let index = 0;
    while (along > lengths[index]) along -= lengths[index++];
    const [a, b] = segments[index];
    const t = along / lengths[index];
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
  });
}

/** Side outlines in metres: a mug (with its handle) and a table. */
const MUG = [
  [0.1, 0.03],
  [0.13, 0.04],
  [0.13, 0.08],
  [0.1, 0.09],
  [0.1, 0.12],
  [0.0, 0.12],
  [0.0, 0.0],
  [0.1, 0.0],
  [0.1, 0.12],
];
const TABLE = [
  [0.05, 0.0],
  [0.05, 0.75],
  [0.0, 0.75],
  [1.2, 0.75],
  [1.15, 0.75],
  [1.15, 0.0],
];

/** Draws points as dots, in one path so a sketch of many points stays a short file. */
const dots = (points, fill, radius = 2.6) => {
  const disc = (x, y) =>
    `M${(x - radius).toFixed(1)},${y.toFixed(1)}a${radius},${radius} 0 1,0 ${2 * radius},0a${radius},${radius} 0 1,0 ${-2 * radius},0`;
  return [element("path", { d: points.map(([x, y]) => disc(x, y)).join(""), fill })];
};

/** Resizing: two objects of very different real sizes become the same size. */
export function resizeSketch() {
  const random = seededRandom(3);
  const mug = sampleOutline(MUG, 60, random);
  const table = sampleOutline(TABLE, 60, random);
  const metre = 150; // pixels per metre in the "as scanned" panel
  const toScan = (x0) => (points) => points.map(([x, y]) => [x0 + x * metre, 215 - y * metre]);
  const toSphere = (cx) => (points) => {
    const mean = [0, 1].map((axis) => points.reduce((sum, p) => sum + p[axis], 0) / points.length);
    const radius = Math.max(...points.map(([x, y]) => Math.hypot(x - mean[0], y - mean[1])));
    return points.map(([x, y]) => [cx + ((x - mean[0]) / radius) * 52, 150 - ((y - mean[1]) / radius) * 52]);
  };
  const [teal, orange] = colours.series;
  const body = [
    text(20, 28, "As scanned", { "font-weight": 700, "font-size": 15 }),
    element("line", { x1: 20, y1: 215, x2: 240, y2: 215, stroke: colours.grid, "stroke-width": 2 }),
    ...dots(toScan(30)(mug), orange),
    ...dots(toScan(70)(table), teal),
    text(30, 238, "mug, 13 cm", { "font-size": 13, fill: colours.muted }),
    text(120, 238, "table, 1.2 m", { "font-size": 13, fill: colours.muted }),
    element("line", { x1: 70, y1: 262, x2: 220, y2: 262, stroke: colours.text, "stroke-width": 2 }),
    text(145, 282, "1 m", { "font-size": 13, "text-anchor": "middle" }),
    element("path", {
      d: "M252,150 h28 m-8,-6 l8,6 l-8,6",
      fill: "none",
      stroke: colours.muted,
      "stroke-width": 2,
    }),
    text(296, 28, "After resizing", { "font-weight": 700, "font-size": 15 }),
    ...[355, 475].map((cx) =>
      element("circle", {
        cx,
        cy: 150,
        r: 52,
        fill: "none",
        stroke: colours.muted,
        "stroke-dasharray": "4 4",
      }),
    ),
    ...dots(toSphere(355)(mug), orange),
    ...dots(toSphere(475)(table), teal),
    text(415, 238, "both fill a sphere of radius 1", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "middle",
    }),
    text(415, 258, "(dashed): real size is gone", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "middle",
    }),
  ];
  return svgDocument(
    {
      width: 540,
      height: 300,
      title: "Resizing removes real size",
      description:
        "Left: a 13 cm mug and a 1.2 m table side by side at real scale; the mug is tiny. Right: after resizing, each object fills a circle of radius 1, so the two look the same size.",
    },
    body,
  );
}
