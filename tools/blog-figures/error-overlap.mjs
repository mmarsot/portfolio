/**
 * The error-overlap figure of part 2: how many of the 581 test objects are wrong in none, one,
 * two or all three training runs. One bar holds every object; a second, zoomed bar spreads the
 * objects that at least one run gets wrong. Drawn from part-2-checks.json, never from typed numbers.
 */
import { colours, count, element, svgDocument, text } from "./svg.mjs";

const WIDTH = 520;
const LEFT = 10;
const BAR = WIDTH - 2 * LEFT;
const PALE = "#fbe3d6";

/** One segment per number of runs a test object is wrong in, with how the figure names it. */
const PARTS = [
  { key: "0", fill: "#d6cfc3", words: "never wrong", ink: colours.text },
  { key: "1", fill: PALE, words: "wrong in one run", ink: colours.text },
  { key: "2", fill: colours.series[1], words: "in two runs", ink: colours.surface },
  { key: "3", fill: colours.dropped, words: "in all three", ink: colours.surface },
];

/** The palest segment gets a thin coral edge so it stays visible on a dark page too. */
const outline = (part) => (part.fill === PALE ? { stroke: colours.series[1], "stroke-width": 1 } : {});

/**
 * @param {{ error_overlap: object, test_objects: number, training_runs: number }} checks - the whole part-2-checks.json.
 * @returns {string} the SVG.
 */
export function errorOverlapFigure({ error_overlap: overlap, test_objects: total, training_runs: runs }) {
  const counts = overlap.objects_wrong_in_n_runs;
  const anyWrong = PARTS.slice(1).reduce((sum, { key }) => sum + counts[key], 0);
  const body = [];
  const topY = 32;
  const barHeight = 34;
  // First bar: every test object. Only the "never wrong" part is labelled inside; the rest is
  // too narrow, so the zoomed bar below names it.
  let at = LEFT;
  const edges = {};
  for (const part of PARTS) {
    const width = (counts[part.key] / total) * BAR;
    edges[part.key] = [at, at + width];
    body.push(
      element("rect", { x: at, y: topY, width, height: barHeight, fill: part.fill, ...outline(part) }),
    );
    at += width;
  }
  body.push(
    text(LEFT + 10, topY + 22, `${count(counts["0"])} never wrong`, { "font-size": 15, "font-weight": 700 }),
    text(LEFT, topY - 8, `All ${count(total)} test objects`, { "font-size": 14, fill: colours.muted }),
  );
  // The zoom: lines from the wrong-somewhere part of the first bar to the full width of the second.
  const zoomTop = topY + barHeight;
  const zoomY = 112;
  const zoomLeft = edges["1"][0];
  const zoomRight = edges["3"][1];
  body.push(
    element("path", {
      d: `M${zoomLeft} ${zoomTop} L${LEFT} ${zoomY} L${LEFT + BAR} ${zoomY} L${zoomRight} ${zoomTop}`,
      fill: colours.faint,
    }),
    text(zoomRight, topY - 8, `${anyWrong} wrong in at least one run`, {
      "font-size": 14,
      "text-anchor": "end",
      "font-weight": 700,
    }),
  );
  // Second bar: the same objects, drawn wide enough to read.
  const zoomHeight = 48;
  at = LEFT;
  for (const part of PARTS.slice(1)) {
    const width = (counts[part.key] / anyWrong) * BAR;
    body.push(
      element("rect", {
        x: at,
        y: zoomY,
        width: width - 1.5,
        height: zoomHeight,
        fill: part.fill,
        ...outline(part),
      }),
      text(at + (width - 1.5) / 2, zoomY + 31, String(counts[part.key]), {
        "font-size": 22,
        "font-weight": 700,
        "text-anchor": "middle",
        fill: part.ink,
      }),
      text(at + (width - 1.5) / 2, zoomY + zoomHeight + 20, part.words, {
        "font-size": 14,
        "text-anchor": "middle",
      }),
    );
    at += width;
  }
  const shared = counts["3"];
  const percent = Math.round(100 * overlap.share_of_first_run_mistakes_shared_by_all);
  body.push(
    text(
      LEFT,
      226,
      `Each run makes ${overlap.mistakes_per_run} mistakes. Only ${shared} of them (${percent} %)`,
      { "font-size": 15, "font-weight": 700 },
    ),
    text(LEFT, 246, "are mistakes of all three runs.", { "font-size": 15, "font-weight": 700 }),
  );
  return svgDocument(
    {
      width: WIDTH,
      height: 262,
      title: "Which test objects the three training runs get wrong",
      description: `Of ${count(total)} test objects, ${count(counts["0"])} are wrong in no training run, ${counts["1"]} in exactly one, ${counts["2"]} in exactly two and ${counts["3"]} in all ${runs}; ${anyWrong} are wrong in at least one. Each run makes ${overlap.mistakes_per_run} mistakes, so ${shared} of them, ${percent} %, are shared by all three.`,
    },
    body,
  );
}
