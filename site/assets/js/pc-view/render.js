/**
 * Canvas 2D drawing: project, sort far to near, stamp one small disc per point.
 * Discs are stamped from a sprite sheet (one disc per colour, depth shade and
 * emphasis), because drawImage is far cheaper than a path and a fill per point.
 */
import { depthOrder, groundRing, project } from "./camera.js";

/** Depth shades: far points fade towards the page, near ones keep their full colour. */
export const SHADES = 6;
const FAR_FADE = 0.45;
const SPRITE = 24;
const MUTED_ALPHA = 0.55;
const MUTED_SIZE = 0.7;

/**
 * The colour of one sprite: the point's colour faded towards the background with depth.
 * @param {number[]} colour - [r, g, b] of the point.
 * @param {number[]} background - [r, g, b] the far points fade towards.
 * @param {number} shade - 0 (nearest) .. SHADES-1 (farthest).
 * @returns {number[]} [r, g, b].
 */
export function shadeColour(colour, background, shade) {
  const mix = (shade / (SHADES - 1)) * FAR_FADE;
  return colour.map((value, index) => Math.round(value + (background[index] - value) * mix));
}

/**
 * Draws point clouds into one canvas.
 * @param {HTMLCanvasElement} canvas - the visible canvas.
 * @returns {{ setStyle: Function, draw: Function }} the renderer.
 */
export function createRenderer(canvas) {
  const context = canvas.getContext("2d");
  const sheet = document.createElement("canvas");
  let style = null;
  let buffers = null;
  let order = null;

  /**
   * Sets each point's colour.
   * @param {{ palette: number[][], index: Uint8Array, muted: Uint8Array }} points - from colourPoints.
   * @param {number[]} background - [r, g, b] far points fade towards.
   */
  function setStyle(points, background) {
    const columns = SHADES * 2;
    sheet.width = columns * SPRITE;
    sheet.height = points.palette.length * SPRITE;
    const pen = sheet.getContext("2d");
    points.palette.forEach((colour, row) => {
      for (let cell = 0; cell < columns; cell++) {
        const [red, green, blue] = shadeColour(colour, background, cell % SHADES);
        const muted = cell >= SHADES;
        pen.globalAlpha = muted ? MUTED_ALPHA : 1;
        pen.fillStyle = `rgb(${red} ${green} ${blue})`;
        pen.strokeStyle = `rgb(${red * 0.8} ${green * 0.8} ${blue * 0.8})`;
        pen.lineWidth = 2;
        pen.beginPath();
        pen.arc((cell + 0.5) * SPRITE, (row + 0.5) * SPRITE, SPRITE / 2 - 1.5, 0, 2 * Math.PI);
        pen.fill();
        if (!muted) pen.stroke();
      }
    });
    style = points;
  }

  /**
   * Draws one frame.
   * @param {Float32Array} positions - the object's points.
   * @param {{ yaw: number, tilt: number, zoom: number }} view - the camera.
   * @param {{ width: number, height: number, ratio: number, ring: string }} target - CSS size,
   *   device pixel ratio and the ground ring's colour.
   */
  function draw(positions, view, target) {
    const width = Math.round(target.width * target.ratio);
    const height = Math.round(target.height * target.ratio);
    if (canvas.width !== width || canvas.height !== height) [canvas.width, canvas.height] = [width, height];
    context.clearRect(0, 0, width, height);
    if (!style || width === 0 || height === 0) return;
    drawRing(positions, view, width, height, target);
    buffers = project(positions, view, width, height, buffers);
    order = depthOrder(buffers.depth, order);
    const count = order.length;
    const base = Math.max(1.6, Math.min(6, 0.3 * Math.sqrt((target.width * target.height) / count)));
    const diameter = base * target.ratio * Math.sqrt(view.zoom);
    const { x, y, depth, scale } = buffers;
    for (let at = 0; at < count; at++) {
      const point = order[at];
      const shade = Math.min(SHADES - 1, Math.max(0, Math.floor(((depth[point] + 1) / 2) * SHADES)));
      const muted = style.muted[point];
      const size = diameter * scale[point] * (muted ? MUTED_SIZE : 1);
      const column = shade + muted * SHADES;
      context.drawImage(
        sheet,
        column * SPRITE,
        style.index[point] * SPRITE,
        SPRITE,
        SPRITE,
        x[point] - size / 2,
        y[point] - size / 2,
        size,
        size,
      );
    }
  }

  function drawRing(positions, view, width, height, target) {
    const ring = project(groundRing(positions), view, width, height);
    context.beginPath();
    for (let step = 0; step <= ring.x.length; step++) {
      const at = step % ring.x.length;
      context[step === 0 ? "moveTo" : "lineTo"](ring.x[at], ring.y[at]);
    }
    context.strokeStyle = target.ring;
    context.lineWidth = target.ratio;
    context.stroke();
  }

  return { setStyle, draw };
}
