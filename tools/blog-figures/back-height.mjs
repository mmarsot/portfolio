/**
 * The first figure of part 6: for the made-up cartoon chair, how many of 10 draws each training run
 * calls chair as the back is raised from 0 to 60 cm. One line of small markers per run; the second
 * line of the x labels gives the same height as a share of the cloud's radius.
 * Drawn from part-6-inputs-back.json.
 */
import { marker, RUN_WORDS } from "./dot-plot.mjs";
import { linear } from "./layer-rows.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const LEFT = 44;
const RIGHT = 362;
const TOP = 62;
const BOTTOM = 222;
/** Vertical nudge of each run's markers, so three equal values do not hide one another. */
const NUDGE = [-3.5, 0, 3.5];

/**
 * A small marker: a circle, a square or a triangle for the first, second and third run.
 * @param {number} run - 0, 1 or 2.
 * @param {number} x - centre x.
 * @param {number} y - centre y.
 * @returns {string} the element.
 */
function smallMarker(run, x, y) {
  const paint = { fill: colours.series[run], stroke: colours.surface, "stroke-width": 0.8 };
  if (run === 0) return element("circle", { cx: x, cy: y, r: 3.4, ...paint });
  if (run === 1) return element("rect", { x: x - 3, y: y - 3, width: 6, height: 6, ...paint });
  return element("path", { d: `M${x} ${y - 4} L${x + 3.7} ${y + 2.8} L${x - 3.7} ${y + 2.8} Z`, ...paint });
}

/**
 * @param {object} inputs - the whole part-6-inputs-back.json.
 * @returns {string} the SVG.
 */
export function backHeightFigure(inputs) {
  const { points } = inputs.back_height;
  const x = linear(0, 60, LEFT, RIGHT);
  const y = linear(0, 10, BOTTOM, TOP);
  const body = RUN_WORDS.flatMap((name, run) => [
    marker(run, 22 + run * 104, 20),
    text(36 + run * 104, 24.5, name, { "font-size": 13 }),
  ]);
  body.push(text(LEFT, 48, "draws called chair, of 10", { "font-size": 13, fill: colours.muted }));
  for (const level of [0, 5, 10]) {
    body.push(
      element("line", { x1: LEFT, y1: y(level), x2: RIGHT, y2: y(level), stroke: colours.grid }),
      text(LEFT - 6, y(level) + 4.5, String(level), {
        "font-size": 13,
        fill: colours.muted,
        "text-anchor": "end",
      }),
    );
  }
  const ticks = [0, 10, 20, 30, 40, 50, 60];
  const shareAt = (cm) => points.find((point) => point.cm === cm).share.toFixed(2);
  body.push(
    ...ticks.flatMap((cm) => [
      element("line", { x1: x(cm), y1: BOTTOM, x2: x(cm), y2: BOTTOM + 4, stroke: colours.muted }),
      text(x(cm), BOTTOM + 19, String(cm), { "font-size": 13, "text-anchor": "middle" }),
      text(x(cm), BOTTOM + 35, shareAt(cm), {
        "font-size": 13,
        fill: colours.muted,
        "text-anchor": "middle",
      }),
    ]),
    text(LEFT, BOTTOM + 55, "back height in cm; below it, share of the cloud's radius", {
      "font-size": 13,
      fill: colours.muted,
    }),
  );
  for (let run = 0; run < 3; run += 1) {
    const path = points
      .map((point, index) => `${index === 0 ? "M" : "L"}${x(point.cm)} ${y(point.draws[run]) + NUDGE[run]}`)
      .join(" ");
    body.push(element("path", { d: path, fill: "none", stroke: colours.series[run], "stroke-width": 1.2 }));
  }
  for (const point of points) {
    for (let run = 0; run < 3; run += 1) {
      body.push(smallMarker(run, x(point.cm), y(point.draws[run]) + NUDGE[run]));
    }
  }
  return svgDocument(
    {
      width: 380,
      height: BOTTOM + 66,
      title: "The made-up chair is named chair once its back is tall enough",
      description: `Draws called chair, of 10, for the made-up cartoon chair as its back goes from 0 to 60 cm, in three training runs. All runs name every draw table up to a back of 10 cm and every draw chair from 30 cm. The first run stays at 10 of 10 from 20 cm, the second from 22.5 cm and the third from 30 cm, up to 60 cm.`,
    },
    body,
  );
}
