/**
 * The swap player's chart, the pure part: one panel per order, identical in style and scale,
 * each a plot of the chair score after every switch over an axis that is the panel's slider,
 * and the strip of the picked region's 64 jumps that sits beside its credit's box. This file says where everything goes
 * and which step a click lands on; draw.js (the page) and tools/blog-figures/swap-score.mjs (the
 * static picture) both draw from it, so the two look alike. No DOM here, so tests can run it.
 */

/** A panel's plot, in drawing units. Drawn 320 wide and shown 320 px or wider, so 14 is 14 px or more. */
export const PANEL = { width: 320, height: 176, left: 34, right: 310, top: 34, bottom: 166 };
/** The row under a plot that holds the slider (the axis line and its thumb), 44 px tall. */
export const AXIS_ROW = 44;
/** The tick labels and the axis title under the slider. */
export const TICKS = { height: 40, values: [0, 8, 16, 24, 32], labelY: 14, titleY: 34 };
export const TEXT_SIZE = 14;
export const TITLE_SIZE = 15;
/**
 * The strip of 64 jumps: a label row, a band of dots, an axis and its labels. The band's middle is
 * the drawing's middle, so the credit's box, centred beside the strip, is centred on the dots.
 */
export const STRIP = { height: 128, labelY: 20, middle: 64, half: 30, axis: 102, tickY: 121, margin: 14 };
const DOT = 2.8;
const STEPS = 32;
const SCORE_RANGE = [-3, 12];
export const SCORE_TICKS = [0, 5, 10];

/** A linear scale from [d0, d1] to [r0, r1]. */
const linear = (d0, d1, r0, r1) => (value) => r0 + ((value - d0) / (d1 - d0)) * (r1 - r0);

/**
 * A panel's scales: x from 0 to 32 switches, y the chair score; the same for both panels.
 * @returns {{ x: (step: number) => number, y: (score: number) => number } & typeof PANEL}
 */
export function panelFrame() {
  return {
    ...PANEL,
    x: linear(0, STEPS, PANEL.left, PANEL.right),
    y: linear(SCORE_RANGE[0], SCORE_RANGE[1], PANEL.bottom, PANEL.top),
  };
}

/**
 * Where the slider must sit so that its thumb's centre is under step k: the track runs from
 * step 1 to step 32, given as shares of the panel's width (swap-player.css uses these numbers).
 * @returns {{ start: number, span: number }} percentages of the panel width.
 */
export function sliderPlacement() {
  const { x } = panelFrame();
  return { start: (x(1) / PANEL.width) * 100, span: ((x(STEPS) - x(1)) / PANEL.width) * 100 };
}

/**
 * The strip's frame at a given drawing width. Its jump scale covers every region's jumps, so the
 * strip keeps one scale whichever region is picked.
 * @param {{ jumps: number[][] }} data - swap-player.json.
 * @param {number} width - the strip's width in drawing units (its width on screen, in px).
 */
export function stripFrame(data, width) {
  const all = data.jumps.flat();
  const low = Math.min(0, Math.floor(Math.min(...all) / 2) * 2);
  const high = Math.max(2, Math.ceil(Math.max(...all) / 2) * 2);
  const spacing = high - low > 10 ? 4 : 2;
  const ticks = [];
  for (let value = Math.ceil(low / spacing) * spacing; value <= high; value += spacing) ticks.push(value);
  return {
    ...STRIP,
    width,
    left: STRIP.margin,
    right: width - STRIP.margin,
    jumpX: linear(low, high, STRIP.margin, width - STRIP.margin),
    ticks,
  };
}

/**
 * A stepped path: flat at each state's score, then straight up or down at the switch.
 * @param {number[]} scores - the score after 0, 1, ... switches.
 * @param {ReturnType<typeof panelFrame>} at - the panel's frame.
 * @returns {string} an SVG path.
 */
export function steppedPath(scores, at) {
  return scores
    .map((score, k) =>
      k === 0
        ? `M${at.x(0).toFixed(1)} ${at.y(score).toFixed(1)}`
        : `H${at.x(k).toFixed(1)} V${at.y(score).toFixed(1)}`,
    )
    .join(" ");
}

/**
 * The vertical step of one switch: the score before it to the score after it.
 * @returns {{ x: number, y1: number, y2: number }}
 */
export function stepSegment(scores, step, at) {
  return { x: at.x(step), y1: at.y(scores[step - 1]), y2: at.y(scores[step]) };
}

/**
 * Places 64 jumps as a dot strip: in value order, each dot at its value and at the height nearest
 * the middle line where it clears the dots already placed. A crowd taller than the band (many
 * jumps near zero) overlaps at the band's edge instead of growing the drawing.
 * @param {number[]} values - the jumps, in order index.
 * @param {ReturnType<typeof stripFrame>} at - the strip's frame.
 * @returns {{ cx: number, cy: number, index: number }[]} the dot centres with each jump's order index.
 */
export function swarm(values, at) {
  const placed = [];
  const gap = DOT * 2 + 0.6;
  const clear = (cx, cy) => placed.every((dot) => Math.hypot(dot.cx - cx, dot.cy - cy) >= gap);
  const byValue = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
  for (const { value, index } of byValue) {
    const cx = at.jumpX(value);
    let offset = 0;
    let best = { offset: 0, room: -1 };
    while (Math.abs(offset) <= at.half - DOT && !clear(cx, at.middle + offset)) {
      const room = Math.min(...placed.map((dot) => Math.hypot(dot.cx - cx, dot.cy - at.middle - offset)));
      if (room > best.room) best = { offset, room };
      offset = offset > 0 ? -offset : -offset + 0.5;
    }
    const fits = Math.abs(offset) <= at.half - DOT;
    placed.push({ cx, cy: at.middle + (fits ? offset : best.offset), index });
  }
  return placed;
}

/**
 * The step a click or tap in a panel's plot means: its nearest switch, measured to each vertical
 * step of that panel's line. Clicks beside the plot mean nothing.
 * @param {number[]} scores - the panel's score line.
 * @param {ReturnType<typeof panelFrame>} at - the panel's frame.
 * @param {number} px - the click, in drawing units.
 * @param {number} py - the click, in drawing units.
 * @returns {number | null} the step, 1 to 32.
 */
export function nearestStep(scores, at, px, py) {
  if (px < at.left - 8 || px > at.right + 8 || py > at.height) return null;
  let best = null;
  for (let step = 1; step < scores.length; step += 1) {
    const { x, y1, y2 } = stepSegment(scores, step, at);
    const nearestY = Math.min(Math.max(py, Math.min(y1, y2)), Math.max(y1, y2));
    const distance = Math.hypot(px - x, py - nearestY);
    if (!best || distance < best.distance) best = { step, distance };
  }
  return best?.step ?? null;
}
