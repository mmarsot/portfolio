/**
 * Shared drawing of part 6's two count figures: stacked panels, each a few rows, each row the share of
 * objects (0 to 100 %) that a training run names as a given class after an edit, one marker per run.
 * Control rows use hollow markers, so no figure relies on colour alone.
 */
import { grid, marker, RUN_WORDS } from "./dot-plot.mjs";
import { linear } from "./layer-rows.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const LEFT = 150;
const RIGHT = 362;
const ROW = 22;
const GAP = 52;
const OFFSETS = [-6, 0, 6];

/**
 * @param {{ title: string, rows: { label: string, counts: number[][], control?: boolean }[] }[]} panels
 *   the panels, top to bottom; counts hold [objects named, objects] for the three runs.
 * @param {{ title: string, description: string, axis: string }} frame - the figure's labels.
 * @returns {string} the SVG.
 */
export function countPanelsFigure(panels, { title, description, axis }) {
  const scale = linear(0, 100, LEFT, RIGHT);
  const body = RUN_WORDS.flatMap((name, run) => [
    marker(run, 22 + run * 104, 20),
    text(36 + run * 104, 24.5, name, { "font-size": 13 }),
  ]);
  let top = 44;
  for (const panel of panels) {
    const bottom = top + 22 + panel.rows.length * ROW;
    body.push(
      text(16, top + 13, panel.title, { "font-size": 13, "font-weight": 700 }),
      ...grid(scale, [0, 25, 50, 75, 100], top + 22, bottom, String),
    );
    panel.rows.forEach((row, index) => {
      const y = top + 22 + index * ROW + ROW / 2;
      const hollow = row.control ?? /^(control|random)/.test(row.label);
      body.push(text(16, y + 4.5, row.label, { "font-size": 13 }));
      row.counts.forEach(([named, objects], run) => {
        body.push(marker(run, scale((100 * named) / objects), y + OFFSETS[run], { hollow }));
      });
    });
    top = bottom + GAP - 22;
  }
  body.push(text(RIGHT, top + 4, axis, { "font-size": 13, fill: colours.muted, "text-anchor": "end" }));
  return svgDocument({ width: 380, height: top + 14, title, description }, body);
}
