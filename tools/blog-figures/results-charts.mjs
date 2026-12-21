/**
 * The results charts, drawn from the pointcloud-xai repository's recorded numbers
 * (pointcloud-xai-results.json): the explained model's most confused pairs of classes.
 */
import { colours, element, svgDocument, text } from "./svg.mjs";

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
