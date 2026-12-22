/**
 * The swap player's chart as an inline SVG: the look of swap-score.svg (same size, type and
 * marks), with its colours from swap-player.css classes so it follows the page's theme. The
 * lines and axes are drawn once; the selected region's two thick steps, the label's leader lines
 * and the strip of its 64 jumps are redrawn on every selection.
 */
import {
  HEIGHT,
  TEXT_SIZE,
  VIEWER_STATES,
  WIDTH,
  X_TICKS,
  Y_TICKS,
  frame,
  stepSegment,
  steppedPath,
  swarm,
} from "./layout.js";
import { formatNumber, placeOf } from "./selection.js";

const SVG = "http://www.w3.org/2000/svg";
/** Where "same region" sits: low on the right, where both lines have long passed. */
const LABEL = { step: 26.5, score: 1.2 };

/** One SVG element with attributes, appended to a parent. */
function add(parent, tag, attributes = {}, words) {
  const node = parent.ownerDocument.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, typeof value === "number" ? String(Number(value.toFixed(1))) : value);
  }
  if (words !== undefined) node.textContent = words;
  parent.append(node);
  return node;
}

/** A text element in the chart's size; class names give its colour. */
const label = (parent, x, y, words, attributes = {}) =>
  add(parent, "text", { x, y, "font-size": TEXT_SIZE, ...attributes }, words);

/**
 * Builds the chart and returns a function that shows one selection on it.
 * @param {Document} document
 * @param {object} data - swap-player.json.
 * @returns {{ svg: SVGSVGElement, at: object, show: (step: number) => void }}
 */
export function buildChart(document, data) {
  const at = frame(data);
  const svg = document.createElementNS(SVG, "svg");
  for (const [name, value] of Object.entries({
    viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
    width: WIDTH,
    height: HEIGHT,
    class: "swap-chart-drawing",
    role: "img",
    "aria-labelledby": "swap-chart-title",
  })) {
    svg.setAttribute(name, String(value));
  }
  add(
    svg,
    "title",
    { id: "swap-chart-title" },
    "The chair score after each switch, in two orders, and the selected region's 64 jumps",
  );
  add(svg, "rect", { width: WIDTH, height: HEIGHT, class: "swap-surface" });
  label(svg, at.left, 22, "chair score", { class: "swap-muted" });
  for (const value of Y_TICKS) {
    add(svg, "line", { x1: at.left, y1: at.y(value), x2: at.right, y2: at.y(value), class: "swap-grid" });
    label(svg, at.left - 6, at.y(value) + 5, String(value), { class: "swap-muted", "text-anchor": "end" });
  }
  for (const value of X_TICKS) {
    label(svg, at.x(value), at.bottom + 20, String(value), { class: "swap-muted", "text-anchor": "middle" });
  }
  label(svg, at.right, at.bottom + 40, "regions switched", { class: "swap-muted", "text-anchor": "end" });
  const leaders = add(svg, "g", { class: "swap-leaders" });
  add(svg, "path", { d: steppedPath(data.tracks.second, at), class: "swap-line-second" });
  add(svg, "path", { d: steppedPath(data.tracks.first, at), class: "swap-line-first" });
  const thick = add(svg, "g", { class: "swap-thick" });
  for (const k of VIEWER_STATES) {
    add(svg, "circle", { cx: at.x(k), cy: at.y(data.tracks.first[k]), r: 5, class: "swap-view-dot" });
  }
  label(svg, at.x(LABEL.step), at.y(LABEL.score), "same region", {
    class: "swap-accent-text",
    "font-weight": 700,
    "text-anchor": "middle",
  });
  add(svg, "line", { x1: at.left, y1: at.stripAxis, x2: at.right, y2: at.stripAxis, class: "swap-grid" });
  for (const value of at.jumpTicks) {
    label(svg, at.jumpX(value), at.stripAxis + 19, formatNumber(value).replace(".00", ""), {
      class: "swap-muted",
      "text-anchor": "middle",
    });
  }
  label(svg, at.left, at.stripTop - 10, "64 jumps", { class: "swap-muted" });
  const strip = add(svg, "g", { class: "swap-strip" });

  const show = (step) => {
    const place = placeOf(data, step);
    thick.replaceChildren();
    leaders.replaceChildren();
    strip.replaceChildren();
    for (const order of ["second", "first"]) {
      const { x, y1, y2 } = stepSegment(data.tracks[order], place[order], at);
      add(thick, "line", { x1: x, y1, x2: x, y2, class: "swap-thick-step" });
      // From the label's nearer end to the middle of the thick step, beside it.
      const right = x > at.x(LABEL.step);
      add(leaders, "line", {
        x1: at.x(LABEL.step) + (right ? 50 : -50),
        y1: at.y(LABEL.score) - 5,
        x2: x + (right ? -5 : 5),
        y2: (y1 + y2) / 2,
        class: "swap-leader",
      });
    }
    const jumps = data.jumps[place.region];
    const dots = swarm(jumps, at);
    // Orders one and two are the two lines above: their jumps are the first two of the 64.
    const order = [...dots].sort((a, b) => (a.index < 2) - (b.index < 2));
    for (const { cx, cy, index } of order) {
      const own = index < 2;
      add(strip, "circle", { cx, cy, r: own ? 4.5 : 2.8, class: own ? "swap-own-jump" : "swap-jump" });
    }
    const credit = data.credit[place.region];
    const mean = at.jumpX(credit);
    add(strip, "line", { x1: mean, y1: at.stripTop - 6, x2: mean, y2: at.stripAxis, class: "swap-mean" });
    const onLeft = mean > at.right - 80;
    label(strip, mean + (onLeft ? -6 : 6), at.stripTop - 10, "its credit", {
      class: "swap-halo",
      "font-weight": 700,
      "text-anchor": onLeft ? "end" : "start",
    });
  };
  return { svg, at, show };
}
