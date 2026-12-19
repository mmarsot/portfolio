/**
 * Shared pieces of the part-3 dot plots: three marker shapes (one per training run, so no figure
 * relies on colour alone), the left-hand run labels, the vertical grid with its tick labels, and
 * a number scale. Every figure is 380 px wide so that, shown at 350 px on a phone, 13 px text
 * stays above 12 px.
 */
import { colours, element, text } from "./svg.mjs";

export const WIDTH = 380;
export const PLOT_LEFT = 104;
export const PLOT_RIGHT = 362;

/** How a figure names the three training runs, in the order of the inputs. */
export const RUN_WORDS = ["first run", "second run", "third run"];

/**
 * A linear scale from data values to x positions of the plot.
 * @param {number} low - value at the left edge.
 * @param {number} high - value at the right edge.
 * @returns {(value: number) => number} the mapping.
 */
export const scaleX = (low, high) => (value) =>
  PLOT_LEFT + ((value - low) / (high - low)) * (PLOT_RIGHT - PLOT_LEFT);

/**
 * One marker: a circle, a square or an upward triangle for the first, second and third run.
 * @param {number} run - 0, 1 or 2.
 * @param {number} x - centre x.
 * @param {number} y - centre y.
 * @param {{ hollow?: boolean, ink?: string }} [options] - hollow markers show the page colour inside.
 * @returns {string} the element.
 */
export function marker(run, x, y, { hollow = false, ink = colours.series[run] } = {}) {
  const paint = { fill: hollow ? colours.surface : ink, stroke: ink, "stroke-width": 2 };
  if (run === 0) return element("circle", { cx: x, cy: y, r: 5.5, ...paint });
  if (run === 1) return element("rect", { x: x - 5, y: y - 5, width: 10, height: 10, ...paint });
  return element("path", { d: `M${x} ${y - 6.5} L${x + 6} ${y + 4.5} L${x - 6} ${y + 4.5} Z`, ...paint });
}

/**
 * The label at the left of one run's line: its marker, then its name.
 * @param {number} run - 0, 1 or 2.
 * @param {number} y - the line's centre.
 * @returns {string[]} the elements.
 */
export function runLabel(run, y) {
  return [marker(run, 14, y), text(28, y + 4.5, RUN_WORDS[run], { "font-size": 13 })];
}

/**
 * Vertical grid lines with a tick label under each.
 * @param {(value: number) => number} scale - value to x.
 * @param {number[]} ticks - the values to mark.
 * @param {number} top - y where the lines start.
 * @param {number} bottom - y where the lines end; labels sit 17 px lower.
 * @param {(value: number) => string} [format] - tick text.
 * @returns {string[]} the elements.
 */
export function grid(scale, ticks, top, bottom, format = String) {
  return ticks.flatMap((value) => [
    element("line", { x1: scale(value), y1: top, x2: scale(value), y2: bottom, stroke: colours.grid }),
    text(scale(value), bottom + 17, format(value), {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "middle",
    }),
  ]);
}

/** Replaces the ASCII hyphen of a negative number with a real minus sign. */
export const minus = (value) => String(value).replace("-", "−");
