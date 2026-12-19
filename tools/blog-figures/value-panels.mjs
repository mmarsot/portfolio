/**
 * Shared drawing of part 7's figures: stacked panels, each a few rows, each row one number per training
 * run (three markers: a circle, a square and a triangle), on an axis of the panel's own range. A panel
 * may carry one dashed vertical line, such as the baseline score or a mark written beforehand.
 */
import { grid, marker, RUN_WORDS } from "./dot-plot.mjs";
import { linear } from "./layer-rows.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const LEFT = 112;
const RIGHT = 362;
const GAP = 14;

/**
 * A small marker (circle, square, triangle), for panels with many rows.
 * @param {number} run - 0, 1 or 2.
 * @param {number} x - centre x.
 * @param {number} y - centre y.
 * @returns {string} the element.
 */
function smallMarker(run, x, y) {
  const paint = { fill: colours.series[run], stroke: colours.surface, "stroke-width": 0.8 };
  if (run === 0) return element("circle", { cx: x, cy: y, r: 3.6, ...paint });
  if (run === 1) return element("rect", { x: x - 3.2, y: y - 3.2, width: 6.4, height: 6.4, ...paint });
  return element("path", { d: `M${x} ${y - 4.2} L${x + 3.9} ${y + 3} L${x - 3.9} ${y + 3} Z`, ...paint });
}

/**
 * @param {{ title: string, min: number, max: number, ticks: number[], line?: { value: number, label: string },
 *   rows: { label: string, values: number[], hollow?: boolean }[] }[]} panels - the panels, top to bottom.
 * @param {{ title: string, description: string, axis: string, row?: number, small?: boolean }} frame
 *   the figure's labels; `row` is the height of one row, `small` selects the small markers.
 * @returns {string} the SVG.
 */
export function valuePanelsFigure(panels, { title, description, axis, row = 26, small = false }) {
  const offsets = small ? [-4.5, 0, 4.5] : [-6, 0, 6];
  const body = RUN_WORDS.flatMap((name, run) => [
    marker(run, 22 + run * 104, 20),
    text(36 + run * 104, 24.5, name, { "font-size": 13 }),
  ]);
  let top = 44;
  for (const panel of panels) {
    const scale = linear(panel.min, panel.max, LEFT, RIGHT);
    const bottom = top + 22 + panel.rows.length * row;
    body.push(
      text(16, top + 13, panel.title, { "font-size": 13, "font-weight": 700 }),
      ...grid(scale, panel.ticks, top + 22, bottom, String),
    );
    panel.rows.forEach((entry, index) => {
      const y = top + 22 + index * row + row / 2;
      body.push(text(16, y + 4.5, entry.label, { "font-size": 13 }));
      entry.values.forEach((value, run) => {
        const x = scale(value);
        const at = y + offsets[run];
        body.push(small ? smallMarker(run, x, at) : marker(run, x, at, { hollow: entry.hollow ?? false }));
      });
    });
    top = bottom + 17;
    if (panel.line) {
      const x = scale(panel.line.value);
      body.push(
        element("line", {
          x1: x,
          y1: top - 17 - panel.rows.length * row,
          x2: x,
          y2: top - 17,
          stroke: colours.text,
          "stroke-width": 1.5,
          "stroke-dasharray": "5 3",
        }),
        text(Math.min(Math.max(x, LEFT + 50), RIGHT - 50), top + 15, panel.line.label, {
          "font-size": 13,
          "text-anchor": "middle",
        }),
      );
      top += 22;
    }
    top += GAP + 14;
  }
  body.push(text(RIGHT, top - 6, axis, { "font-size": 13, fill: colours.muted, "text-anchor": "end" }));
  return svgDocument({ width: 380, height: top + 12, title, description }, body);
}
