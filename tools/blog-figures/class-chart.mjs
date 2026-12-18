/**
 * How many objects each ScanObjectNN class has, training and test stacked,
 * largest class first, from the label counts in pointcloud-xai-results.json.
 */
import { colours, count, element, svgDocument, text } from "./svg.mjs";

/**
 * @param {{ name: string, train: number, test: number }[]} classes - objects per class.
 * @returns {string} the SVG.
 */
export function classChart(classes) {
  const sorted = [...classes].sort((a, b) => b.train + b.test - (a.train + a.test));
  const left = 90;
  const top = 44;
  const row = 22;
  const scale = 400 / Math.max(...sorted.map((c) => c.train + c.test));
  const [teal, orange] = colours.series;
  const legend = [
    element("rect", { x: left, y: 12, width: 12, height: 12, rx: 2, fill: teal }),
    text(left + 18, 22, "training", { "font-size": 13 }),
    element("rect", { x: left + 100, y: 12, width: 12, height: 12, rx: 2, fill: orange }),
    text(left + 118, 22, "test", { "font-size": 13 }),
  ];
  const bars = sorted.flatMap(({ name, train, test }, i) => {
    const y = top + i * row;
    return [
      text(left - 10, y + 13, name, { "font-size": 13, "text-anchor": "end" }),
      element("rect", { x: left, y, width: train * scale, height: 16, fill: teal }),
      element("rect", { x: left + train * scale, y, width: test * scale, height: 16, fill: orange }),
      text(left + (train + test) * scale + 6, y + 13, count(train + test), {
        "font-size": 12,
        fill: colours.muted,
      }),
    ];
  });
  const total = (key) => count(classes.reduce((sum, c) => sum + c[key], 0));
  return svgDocument(
    {
      width: 560,
      height: top + sorted.length * row + 6,
      title: "Objects per class in ScanObjectNN",
      description: `Objects per class, training and test, largest first: ${sorted
        .map((c) => `${c.name} ${c.train} and ${c.test}`)
        .join(", ")}. ${total("train")} training and ${total("test")} test objects in all.`,
    },
    [...legend, ...bars],
  );
}
