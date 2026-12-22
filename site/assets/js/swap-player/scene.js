/**
 * What the swap player's chart draws, as plain lists of SVG elements: a panel per order, the tick
 * labels under its slider, and the strip of the picked region's 64 jumps. Each element names its
 * role (a class of swap-player.css on the page; a colour of svg.mjs in the static picture that
 * tools/blog-figures/swap-score.mjs builds from the same lists), so both draw the same chart.
 */
import {
  SCORE_TICKS,
  TEXT_SIZE,
  TICKS,
  TITLE_SIZE,
  panelFrame,
  stepSegment,
  steppedPath,
  stripFrame,
  swarm,
} from "./layout.js";
import { ORDERS, formatNumber, placeOf } from "./selection.js";

/** @typedef {{ tag: string, role: string, attributes: Record<string, string | number>, text?: string }} Mark */

const text = (x, y, words, role, extra = {}) => ({
  tag: "text",
  role,
  attributes: { x, y, "font-size": TEXT_SIZE, ...extra },
  text: words,
});

/**
 * One order's panel: its title, the score grid, its line and the picked region's riser in the
 * accent colour; a jump too small to show as a riser gets an accent dot, so it is still the mark
 * that stands out.
 * @param {object} data - swap-player.json.
 * @param {"first" | "second"} order
 * @param {number} step - the first order's step of the picked region.
 * @returns {Mark[]}
 */
export function panelScene(data, order, step) {
  const at = panelFrame();
  const scores = data.tracks[order];
  const marks = [
    text(at.left - 26, 18, ORDERS.find((entry) => entry.key === order).name, "swap-title", {
      "font-size": TITLE_SIZE,
      "font-weight": 700,
    }),
    text(at.right, 18, "chair score", "swap-muted", { "text-anchor": "end" }),
  ];
  for (const value of SCORE_TICKS) {
    const y = at.y(value);
    marks.push({ tag: "line", role: "swap-grid", attributes: { x1: at.left, y1: y, x2: at.right, y2: y } });
    marks.push(text(at.left - 6, y + 5, String(value), "swap-muted", { "text-anchor": "end" }));
  }
  marks.push({ tag: "path", role: "swap-score-line", attributes: { d: steppedPath(scores, at) } });
  const { x, y1, y2 } = stepSegment(scores, placeOf(data, step)[order], at);
  marks.push({ tag: "line", role: "swap-thick-step", attributes: { x1: x, y1, x2: x, y2 } });
  if (Math.abs(y1 - y2) < 6) {
    marks.push({ tag: "circle", role: "swap-thick-dot", attributes: { cx: x, cy: (y1 + y2) / 2, r: 5 } });
  }
  return marks;
}

/**
 * The tick labels and the axis title under a panel's slider.
 * @returns {Mark[]}
 */
export function ticksScene() {
  const at = panelFrame();
  return [
    ...TICKS.values.map((value) =>
      text(at.x(value), TICKS.labelY, String(value), "swap-muted", { "text-anchor": "middle" }),
    ),
    text(at.right, TICKS.titleY, "regions switched", "swap-muted", { "text-anchor": "end" }),
  ];
}

/**
 * The strip: the picked region's jump in each of the 64 orders (the two panels' orders in the
 * accent colour), its mean marked as its credit, on one scale for every region.
 * @param {object} data - swap-player.json.
 * @param {number} step - the first order's step of the picked region.
 * @param {number} width - the strip's width in drawing units.
 * @returns {Mark[]}
 */
export function stripScene(data, step, width) {
  const at = stripFrame(data, width);
  const { region } = placeOf(data, step);
  const marks = [
    text(at.left, at.labelY, `${data.orders} jumps`, "swap-muted"),
    { tag: "line", role: "swap-grid", attributes: { x1: at.left, y1: at.axis, x2: at.right, y2: at.axis } },
    ...at.ticks.map((value) =>
      text(at.jumpX(value), at.tickY, formatNumber(value).replace(".00", ""), "swap-muted", {
        "text-anchor": "middle",
      }),
    ),
  ];
  const dots = swarm(data.jumps[region], at);
  // Orders one and two are the two panels: their jumps are the first two of the 64, drawn last.
  for (const { cx, cy, index } of [...dots].sort((a, b) => (a.index < 2) - (b.index < 2))) {
    const own = index < 2;
    marks.push({
      tag: "circle",
      role: own ? "swap-own-jump" : "swap-jump",
      attributes: { cx, cy, r: own ? 4.5 : 2.8 },
    });
  }
  const mean = at.jumpX(data.credit[region]);
  marks.push({
    tag: "line",
    role: "swap-mean",
    attributes: { x1: mean, y1: at.labelY + 6, x2: mean, y2: at.axis },
  });
  const onLeft = mean > at.right - 80;
  marks.push(
    text(mean + (onLeft ? -6 : 6), at.labelY, "its credit", "swap-halo", {
      "font-weight": 700,
      "text-anchor": onLeft ? "end" : "start",
    }),
  );
  return marks;
}
