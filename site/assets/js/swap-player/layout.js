/**
 * The swap player's chart, the pure part: where everything goes in its 380-wide drawing (the size
 * of swap-score.svg, which the drawing replaces), the stepped score lines, the strip of one
 * region's 64 jumps, and which step a click lands on. No DOM here, so tests can run it.
 */

export const WIDTH = 380;
export const HEIGHT = 431;
const LEFT = 40;
const RIGHT = 366;
const TOP = 34;
const BOTTOM = 232;
/** The strip of 64 jumps: a band around its middle line, then its own axis. */
const STRIP_MIDDLE = 346;
const STRIP_HALF = 40;
const STRIP_AXIS = 401;
const DOT = 2.8;
/** Drawn 380 wide and shown down to 348 px on a phone: 15 px text stays above 13 px there. */
export const TEXT_SIZE = 15;
/** The four step views above the chart (0, 11, 21 and 32 regions switched), dotted on the first line. */
export const VIEWER_STATES = [0, 11, 21, 32];
export const X_TICKS = [0, 11, 21, 32];
export const Y_TICKS = [0, 5, 10];

/** A linear scale from [d0, d1] to [r0, r1]. */
const linear = (d0, d1, r0, r1) => (value) => r0 + ((value - d0) / (d1 - d0)) * (r1 - r0);

/**
 * The chart's frame for one data file: scales and fixed positions. The jump scale covers every
 * region's jumps, so the strip keeps one scale whichever region is picked.
 * @param {{ tracks: { first: number[], second: number[] }, jumps: number[][] }} data - swap-player.json.
 */
export function frame(data) {
  const all = data.jumps.flat();
  const low = Math.min(0, Math.floor(Math.min(...all) / 2) * 2);
  const high = Math.max(2, Math.ceil(Math.max(...all) / 2) * 2);
  const spacing = high - low > 10 ? 4 : 2;
  const ticks = [];
  for (let value = Math.ceil(low / spacing) * spacing; value <= high; value += spacing) ticks.push(value);
  return {
    left: LEFT,
    right: RIGHT,
    top: TOP,
    bottom: BOTTOM,
    x: linear(0, data.tracks.first.length - 1, LEFT, RIGHT),
    y: linear(-3, 12, BOTTOM, TOP),
    jumpX: linear(low, high, LEFT, RIGHT),
    jumpTicks: ticks,
    stripTop: STRIP_MIDDLE - STRIP_HALF,
    stripAxis: STRIP_AXIS,
  };
}

/**
 * A stepped path: flat at each state's score, then straight up or down at the switch.
 * @param {number[]} scores - the score after 0, 1, ... switches.
 * @param {ReturnType<typeof frame>} at - the chart's frame.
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
 * @param {ReturnType<typeof frame>} at - the chart's frame.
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
    while (Math.abs(offset) <= STRIP_HALF - DOT && !clear(cx, STRIP_MIDDLE + offset)) {
      const room = Math.min(...placed.map((dot) => Math.hypot(dot.cx - cx, dot.cy - STRIP_MIDDLE - offset)));
      if (room > best.room) best = { offset, room };
      offset = offset > 0 ? -offset : -offset + 0.5;
    }
    const fits = Math.abs(offset) <= STRIP_HALF - DOT;
    placed.push({ cx, cy: STRIP_MIDDLE + (fits ? offset : best.offset), index });
  }
  return placed;
}

/**
 * The step a click or tap means: the nearest switch of the nearer line, measured to each vertical
 * step of both lines. Clicks off the plot (below its axis) mean nothing.
 * @param {{ first: number[], second: number[] }} tracks - the two score lines.
 * @param {ReturnType<typeof frame>} at - the chart's frame.
 * @param {number} px - the click, in drawing units.
 * @param {number} py - the click, in drawing units.
 * @returns {{ order: "first" | "second", step: number } | null}
 */
export function nearestStep(tracks, at, px, py) {
  if (py > at.bottom + 12 || px < at.left - 12 || px > at.right + 12) return null;
  let best = null;
  for (const order of ["first", "second"]) {
    for (let step = 1; step < tracks[order].length; step += 1) {
      const { x, y1, y2 } = stepSegment(tracks[order], step, at);
      const nearestY = Math.min(Math.max(py, Math.min(y1, y2)), Math.max(y1, y2));
      const distance = Math.hypot(px - x, py - nearestY);
      if (!best || distance < best.distance) best = { order, step, distance };
    }
  }
  return best && { order: best.order, step: best.step };
}
