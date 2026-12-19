/**
 * The results charts, drawn from the pointcloud-xai repository's recorded numbers
 * (pointcloud-xai-results.json): test accuracy per variant, frozen and fine-tuned, the PB_T50_RS split and
 * the explained model's most confused pairs of classes.
 */
import { colours, count, element, svgDocument, text } from "./svg.mjs";

/**
 * Test accuracy per variant for the frozen encoder and the fine-tuned one, as a dot plot: the
 * line between the two dots is what fine-tuning the encoder adds.
 * @param {{ variant: string, testAcc: number }[]} fineTuned - one row per variant.
 * @param {{ variant: string, testAcc: number }[]} frozen - the same variants, encoder frozen.
 * @returns {string} the SVG.
 */
export function scoresChart(fineTuned, frozen) {
  const left = 120;
  const right = 470;
  const x = (percent) => left + ((percent - 70) / 25) * (right - left);
  const [tuned, still] = colours.series;
  const body = [70, 75, 80, 85, 90, 95].flatMap((p) => [
    element("line", { x1: x(p), y1: 44, x2: x(p), y2: 190, stroke: colours.grid }),
    text(x(p), 212, `${p} %`, { "font-size": 13, fill: colours.muted, "text-anchor": "middle" }),
  ]);
  body.push(
    element("circle", { cx: 128, cy: 22, r: 6, fill: still }),
    text(140, 27, "frozen encoder", { "font-size": 13 }),
    element("circle", { cx: 262, cy: 22, r: 6, fill: tuned }),
    text(274, 27, "fine-tuned", { "font-size": 13 }),
  );
  const dot = (percent, row, fill) => [
    element("circle", { cx: x(percent), cy: row, r: 6, fill, stroke: colours.surface, "stroke-width": 2 }),
    text(x(percent), row - 12, percent.toFixed(1), { "font-size": 12, "text-anchor": "middle" }),
  ];
  fineTuned.forEach(({ variant, testAcc }, i) => {
    const before = frozen.find((row) => row.variant === variant).testAcc;
    const row = 70 + i * 50;
    body.push(
      text(left - 12, row + 5, variant, { "font-size": 13, "text-anchor": "end", "font-weight": 700 }),
      element("line", {
        x1: x(before),
        y1: row,
        x2: x(testAcc),
        y2: row,
        stroke: colours.muted,
        "stroke-width": 2,
      }),
      ...dot(before, row, still),
      ...dot(testAcc, row, tuned),
    );
  });
  body.push(
    text((left + right) / 2, 236, "% of the test objects right", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "middle",
    }),
  );
  const summary = fineTuned
    .map(
      (s) =>
        `${s.variant}: frozen ${frozen.find((f) => f.variant === s.variant).testAcc} %, fine-tuned ${s.testAcc} %`,
    )
    .join("; ");
  return svgDocument(
    {
      width: 500,
      height: 250,
      title: "Test accuracy per variant, encoder frozen and fine-tuned",
      description: `Overall test accuracy of the classifier on each ScanObjectNN variant, with the encoder frozen and fine-tuned. ${summary}.`,
    },
    body,
  );
}

/**
 * The PB_T50_RS training copies: trained on, held out for validation, or excluded.
 * @param {{ train: number, validation: number, excluded: number }} split - copy counts.
 * @returns {string} the SVG.
 */
export function splitChart(split) {
  const parts = [
    ["train", split.train, colours.series[0]],
    ["validation", split.validation, colours.series[1]],
    ["excluded", split.excluded, "#9aa5a3"],
  ];
  const total = parts.reduce((sum, [, n]) => sum + n, 0);
  const width = 460;
  let at = 20;
  const body = [];
  // The narrow middle part is labelled above the bar, the outer two below it, so no labels collide.
  parts.forEach(([name, n, hue], i) => {
    const w = (n / total) * width;
    body.push(element("rect", { x: at, y: 62, width: Math.max(w - 2, 1), height: 34, rx: 4, fill: hue }));
    const percent = ((100 * n) / total).toFixed(1);
    const anchor = i === parts.length - 1 ? { "text-anchor": "end", x: at + w - 2 } : { x: at };
    const top = i === 1 ? 20 : 120;
    body.push(text(anchor.x, top, name, { "font-size": 13, "font-weight": 700, ...anchor }));
    body.push(text(anchor.x, top + 18, `${count(n)} · ${percent} %`, { "font-size": 13, ...anchor }));
    at += w;
  });
  return svgDocument(
    {
      width: 500,
      height: 152,
      title: "Where the PB_T50_RS training copies go",
      description: `Of ${count(total)} PB_T50_RS training copies: ${parts.map(([name, n]) => `${count(n)} ${name}`).join(", ")}.`,
    },
    body,
  );
}

/**
 * The most confused pairs of classes of the model the series explains, on its test set.
 * @param {{ variant: string, pairs: { pair: string, mistakes: number }[] }} mistakes - from the
 *   results file: the variant and its pairs, counting mistakes in both directions.
 * @returns {string} the SVG.
 */
export function pairsChart({ variant, pairs }) {
  const left = 130;
  const scale = 300 / Math.max(...pairs.map((p) => p.mistakes));
  const body = pairs.flatMap(({ pair, mistakes }, i) => {
    const y = 16 + i * 34;
    return [
      text(left - 10, y + 17, pair, { "font-size": 13, "text-anchor": "end" }),
      element("rect", { x: left, y, width: mistakes * scale, height: 24, rx: 4, fill: colours.series[0] }),
      text(left + mistakes * scale + 8, y + 17, String(mistakes), { "font-size": 13 }),
    ];
  });
  return svgDocument(
    {
      width: 500,
      height: 16 + pairs.length * 34,
      title: `Most confused pairs on the ${variant} test set`,
      description: `Mistakes in both directions: ${pairs.map((p) => `${p.pair} ${p.mistakes}`).join(", ")}.`,
    },
    body,
  );
}
