/**
 * The results charts, drawn from the pointcloud-xai repository's recorded numbers
 * (pointcloud-xai-results.json): accuracy per variant, the PB_T50_RS split and
 * the most confused pairs of classes.
 */
import { colours, count, element, svgDocument, text } from "./svg.mjs";

/**
 * Validation and test accuracy per variant, as a dot plot: the gap is the message.
 * @param {{ variant: string, valAcc: number, testAcc: number }[]} scores - one row per variant.
 * @returns {string} the SVG.
 */
export function scoresChart(scores) {
  const left = 120;
  const right = 470;
  const x = (percent) => left + ((percent - 80) / 15) * (right - left);
  const [test, validation] = colours.series;
  const body = [80, 85, 90, 95].flatMap((p) => [
    element("line", { x1: x(p), y1: 44, x2: x(p), y2: 190, stroke: colours.grid }),
    text(x(p), 212, `${p} %`, { "font-size": 13, fill: colours.muted, "text-anchor": "middle" }),
  ]);
  body.push(
    element("circle", { cx: 128, cy: 22, r: 6, fill: test }),
    text(140, 27, "test", { "font-size": 13 }),
    element("circle", { cx: 200, cy: 22, r: 6, fill: validation }),
    text(212, 27, "validation (picks the epoch)", { "font-size": 13 }),
  );
  scores.forEach(({ variant, valAcc, testAcc }, i) => {
    const row = 70 + i * 50;
    body.push(
      text(left - 12, row + 5, variant, { "font-size": 13, "text-anchor": "end", "font-weight": 700 }),
    );
    body.push(
      element("line", {
        x1: x(testAcc),
        y1: row,
        x2: x(valAcc),
        y2: row,
        stroke: colours.muted,
        "stroke-width": 2,
      }),
    );
    body.push(
      element("circle", {
        cx: x(testAcc),
        cy: row,
        r: 6,
        fill: test,
        stroke: colours.surface,
        "stroke-width": 2,
      }),
    );
    body.push(
      element("circle", {
        cx: x(valAcc),
        cy: row,
        r: 6,
        fill: validation,
        stroke: colours.surface,
        "stroke-width": 2,
      }),
    );
    body.push(text(x(testAcc), row - 12, `${testAcc}`, { "font-size": 12, "text-anchor": "middle" }));
    body.push(text(x(valAcc), row - 12, `${valAcc}`, { "font-size": 12, "text-anchor": "middle" }));
  });
  body.push(
    text((left + right) / 2, 236, "overall accuracy", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "middle",
    }),
  );
  const summary = scores.map((s) => `${s.variant}: validation ${s.valAcc} %, test ${s.testAcc} %`).join("; ");
  return svgDocument(
    {
      width: 500,
      height: 250,
      title: "Validation and test accuracy per variant",
      description: `Overall accuracy of the fine-tuned model on each ScanObjectNN variant. ${summary}.`,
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
 * The most confused pairs of classes on the PB_T50_RS test set.
 * @param {{ pair: string, mistakes: number }[]} pairs - mistakes in both directions.
 * @returns {string} the SVG.
 */
export function pairsChart(pairs) {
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
      title: "Most confused pairs on the PB_T50_RS test set",
      description: `Mistakes in both directions: ${pairs.map((p) => `${p.pair} ${p.mistakes}`).join(", ")}.`,
    },
    body,
  );
}
