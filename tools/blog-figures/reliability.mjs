/**
 * The reliability figure of part 2: for the first training run, how confident the classifier says
 * it is against how often it is right, before and after the temperature fix, with the number of
 * test objects in each confidence bin underneath. Drawn from part-2-checks.json.
 */
import { colours, count, element, svgDocument, text } from "./svg.mjs";

const WIDTH = 540;
const LEFT = 70;
const PLOT_WIDTH = 440;
const TOP = 14;
const PLOT_HEIGHT = 300;
const MAX_RADIUS = 17;
const MIN_RADIUS = 3;
/** Bins with fewer objects than this are drawn hollow: their share right is mostly chance. */
const FEW = 5;

/**
 * @param {{ reliability: object, test_objects: number }} checks - the whole part-2-checks.json.
 * @returns {string} the SVG.
 */
export function reliabilityFigure({ reliability, test_objects: total }) {
  const series = [
    { key: "bins_before_temperature_fix", words: "before the fix", fill: colours.series[1], shape: "square" },
    { key: "bins_after_temperature_fix", words: "after the fix", fill: colours.kept, shape: "circle" },
  ];
  const x = (share) => LEFT + share * PLOT_WIDTH;
  const y = (share) => TOP + (1 - share) * PLOT_HEIGHT;
  const bottom = TOP + PLOT_HEIGHT;
  const body = [];
  // The last bin holds nearly every object: shade its column, in the plot and in the count strip.
  const last = reliability[series[0].key].at(-1);
  body.push(
    element("rect", {
      x: x(last.low),
      y: TOP,
      width: (last.high - last.low) * PLOT_WIDTH,
      height: PLOT_HEIGHT + 120,
      fill: colours.faint,
    }),
  );
  for (const share of [0, 0.25, 0.5, 0.75, 1]) {
    body.push(
      element("line", { x1: LEFT, y1: y(share), x2: LEFT + PLOT_WIDTH, y2: y(share), stroke: colours.grid }),
      text(LEFT - 8, y(share) + 5, `${share * 100}`, {
        "font-size": 13,
        fill: colours.muted,
        "text-anchor": "end",
      }),
    );
  }
  for (const share of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
    body.push(
      text(x(share), bottom + 18, `${Math.round(share * 100)}`, {
        "font-size": 13,
        fill: colours.muted,
        "text-anchor": "middle",
      }),
    );
  }
  const slope = Math.atan2(-PLOT_HEIGHT, PLOT_WIDTH) * (180 / Math.PI);
  const textAt = [x(0.12), y(0.12) - 8];
  body.push(
    element("line", {
      x1: x(0),
      y1: y(0),
      x2: x(1),
      y2: y(1),
      stroke: colours.floor,
      "stroke-width": 1.5,
      "stroke-dasharray": "5 4",
    }),
    text(textAt[0], textAt[1], "perfect: stated = real", {
      "font-size": 13,
      fill: colours.muted,
      transform: `rotate(${slope.toFixed(1)} ${textAt[0]} ${textAt[1]})`,
    }),
    text(LEFT + PLOT_WIDTH / 2, bottom + 40, "stated confidence (%)", {
      "font-size": 14,
      "font-weight": 700,
      "text-anchor": "middle",
    }),
    text(14, TOP + PLOT_HEIGHT / 2, "share actually right (%)", {
      "font-size": 14,
      "font-weight": 700,
      "text-anchor": "middle",
      transform: `rotate(-90 14 ${TOP + PLOT_HEIGHT / 2})`,
    }),
  );
  const biggest = Math.max(...series.flatMap(({ key }) => reliability[key].map((bin) => bin.count)));
  const marker = (shape, px, py, r, style) =>
    shape === "circle"
      ? element("circle", { cx: px, cy: py, r, ...style })
      : element("rect", { x: px - r, y: py - r, width: 2 * r, height: 2 * r, ...style });
  series.forEach(({ key, fill, shape, words }, rank) => {
    for (const bin of reliability[key].filter((entry) => entry.count > 0)) {
      // Marker area is proportional to the objects in the bin; the floor keeps the smallest visible.
      const r = Math.max(MIN_RADIUS, MAX_RADIUS * Math.sqrt(bin.count / biggest));
      const style =
        bin.count < FEW
          ? { fill: "none", stroke: fill, "stroke-width": 1.5, "stroke-opacity": 0.45 }
          : { fill, "fill-opacity": 0.85, stroke: colours.surface, "stroke-width": 1.5 };
      body.push(marker(shape, x(bin.mean_confidence), y(bin.accuracy), r, style));
    }
    // The top bin, annotated beside its marker's column with a leader line, in place of a legend.
    const top = reliability[key].at(-1);
    const ly = y(0.24 - rank * 0.15);
    const mx = x(top.mean_confidence);
    const my = y(top.accuracy) + MAX_RADIUS * Math.sqrt(top.count / biggest);
    body.push(
      marker(shape, x(0.4), ly - 5, 6, { fill }),
      text(x(0.4) + 14, ly, `${words}`, { "font-size": 14, "font-weight": 700 }),
      text(x(0.4) + 14, ly + 17, `${count(top.count)} objects, ${(top.accuracy * 100).toFixed(1)} % right`, {
        "font-size": 13,
      }),
      element("path", {
        d: `M${x(0.88)} ${ly + 12} H${mx} V${my}`,
        fill: "none",
        stroke: fill,
        "stroke-width": 1.5,
      }),
    );
    // Count strip: one row per series, one number under each bin.
    const rowY = bottom + 88 + rank * 22;
    body.push(
      marker(shape, 12, rowY - 5, 5, { fill }),
      text(24, rowY, rank ? "after" : "before", { "font-size": 13 }),
    );
    reliability[key].forEach((bin) =>
      body.push(
        text(x((bin.low + bin.high) / 2), rowY, count(bin.count), {
          "font-size": 13,
          "text-anchor": "middle",
          "font-weight": bin === reliability[key].at(-1) ? 700 : 400,
        }),
      ),
    );
  });
  // Key for the hollow markers: bins too small for their share right to mean anything.
  body.push(
    element("circle", {
      cx: x(0.03),
      cy: y(0.9),
      r: 4,
      fill: "none",
      stroke: colours.muted,
      "stroke-opacity": 0.6,
      "stroke-width": 1.5,
    }),
    element("rect", {
      x: x(0.03) + 12,
      y: y(0.9) - 4,
      width: 8,
      height: 8,
      fill: "none",
      stroke: colours.muted,
      "stroke-opacity": 0.6,
      "stroke-width": 1.5,
    }),
    text(x(0.03) + 28, y(0.9) + 5, `hollow: fewer than ${FEW} objects`, {
      "font-size": 13,
      fill: colours.muted,
    }),
    text(x(0.03), y(0.9) + 20, "marker area = objects in the bin", { "font-size": 13, fill: colours.muted }),
  );
  body.push(text(LEFT, bottom + 66, "test objects in each bin", { "font-size": 13, fill: colours.muted }));
  const lastBefore = reliability[series[0].key].at(-1);
  const lastAfter = reliability[series[1].key].at(-1);
  return svgDocument(
    {
      width: WIDTH,
      height: bottom + 126,
      title: "Stated confidence against how often the classifier is right",
      description: `First training run, ${count(total)} test objects, ten confidence bins. Before the fix, ${count(lastBefore.count)} objects sit in the top bin (90 to 100 % stated) and ${(lastBefore.accuracy * 100).toFixed(1)} % of them are right. After the fix, ${count(lastAfter.count)} sit there and ${(lastAfter.accuracy * 100).toFixed(1)} % are right. Marker area shows how many objects a bin holds; bins with fewer than ${FEW} objects are hollow and faint. A dashed diagonal marks perfect agreement.`,
    },
    body,
  );
}
