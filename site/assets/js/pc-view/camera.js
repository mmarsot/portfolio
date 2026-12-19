/**
 * The orbit camera: a view is { yaw, tilt, zoom } in degrees and a factor.
 * The data's z axis is up and stays up on screen at every yaw; tilt looks
 * down on the object (positive) or up at it (negative), never past the pole.
 */

export const DEFAULT_VIEW = Object.freeze({ yaw: -35, tilt: 18, zoom: 1 });
export const TILT_LIMIT = 80;
export const ZOOM_RANGE = [0.6, 4];
/** Camera distance in unit-sphere radii: a mild perspective, enough to read near from far. */
const DISTANCE = 4;

/**
 * Brings a partial view into range: yaw wraps to [-180, 180), tilt and zoom are clamped.
 * @param {{ yaw?: number, tilt?: number, zoom?: number }} view - the wanted view.
 * @param {{ yaw: number, tilt: number, zoom: number }} [base] - values for missing fields.
 * @returns {{ yaw: number, tilt: number, zoom: number }} a valid view.
 */
export function clampView(view, base = DEFAULT_VIEW) {
  const yaw = Number.isFinite(view.yaw) ? view.yaw : base.yaw;
  const tilt = Number.isFinite(view.tilt) ? view.tilt : base.tilt;
  const zoom = Number.isFinite(view.zoom) ? view.zoom : base.zoom;
  return {
    yaw: ((((yaw + 180) % 360) + 360) % 360) - 180,
    tilt: Math.max(-TILT_LIMIT, Math.min(TILT_LIMIT, tilt)),
    zoom: Math.max(ZOOM_RANGE[0], Math.min(ZOOM_RANGE[1], zoom)),
  };
}

/**
 * Projects points to the screen.
 * @param {Float32Array} positions - x,y,z interleaved, inside the unit sphere, z up.
 * @param {{ yaw: number, tilt: number, zoom: number }} view - the camera.
 * @param {number} width - drawing width in pixels.
 * @param {number} height - drawing height in pixels.
 * @param {{ x: Float32Array, y: Float32Array, depth: Float32Array, scale: Float32Array }} [out]
 *   reusable arrays, so a redraw allocates nothing.
 * @returns {{ x: Float32Array, y: Float32Array, depth: Float32Array, scale: Float32Array }}
 *   screen pixels (y down), depth (larger is farther, in [-1, 1]) and perspective scale.
 */
export function project(positions, view, width, height, out) {
  const count = positions.length / 3;
  const result = out?.x.length === count ? out : allocate(count);
  const yaw = (view.yaw * Math.PI) / 180;
  const tilt = (view.tilt * Math.PI) / 180;
  const [cosYaw, sinYaw, cosTilt, sinTilt] = [Math.cos(yaw), Math.sin(yaw), Math.cos(tilt), Math.sin(tilt)];
  const radius = 0.46 * Math.min(width, height) * view.zoom;
  const [centreX, centreY] = [width / 2, height / 2];
  for (let index = 0, at = 0; index < count; index++, at += 3) {
    const [x, y, z] = [positions[at], positions[at + 1], positions[at + 2]];
    const right = x * cosYaw - y * sinYaw;
    const away = x * sinYaw + y * cosYaw;
    const up = z * cosTilt + away * sinTilt;
    const depth = away * cosTilt - z * sinTilt;
    const scale = DISTANCE / (DISTANCE + depth);
    result.x[index] = centreX + right * scale * radius;
    result.y[index] = centreY - up * scale * radius;
    result.depth[index] = depth;
    result.scale[index] = scale;
  }
  return result;
}

function allocate(count) {
  const make = () => new Float32Array(count);
  return { x: make(), y: make(), depth: make(), scale: make() };
}

/**
 * Painter's order: far points first, so nearer ones cover them. A counting sort
 * over depth bins: linear time, and the order within one bin does not show.
 * @param {Float32Array} depth - per-point depth in [-1, 1], larger is farther.
 * @param {Uint32Array} [out] - reusable index array.
 * @returns {Uint32Array} point indices, farthest first.
 */
export function depthOrder(depth, out) {
  const bins = 1024;
  const order = out?.length === depth.length ? out : new Uint32Array(depth.length);
  const counts = new Uint32Array(bins + 1);
  const binOf = (value) => Math.max(0, Math.min(bins - 1, Math.floor(((1 - value) / 2) * bins)));
  for (const value of depth) counts[binOf(value) + 1]++;
  for (let bin = 1; bin <= bins; bin++) counts[bin] += counts[bin - 1];
  for (let index = 0; index < depth.length; index++) order[counts[binOf(depth[index])]++] = index;
  return order;
}

/**
 * The faint ground ring: a circle of radius 1 around the vertical axis at the
 * object's lowest point, so "up" stays readable when the object turns.
 * @param {Float32Array} positions - the object's points.
 * @param {number} [steps] - segments of the circle.
 * @returns {Float32Array} x,y,z interleaved points of the circle.
 */
export function groundRing(positions, steps = 64) {
  let floor = Infinity;
  for (let at = 2; at < positions.length; at += 3) floor = Math.min(floor, positions[at]);
  const ring = new Float32Array(steps * 3);
  for (let step = 0; step < steps; step++) {
    const angle = (step / steps) * 2 * Math.PI;
    ring.set([Math.cos(angle), Math.sin(angle), floor], step * 3);
  }
  return ring;
}
