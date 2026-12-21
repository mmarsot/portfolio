/**
 * The opening figure of part 1: the explorer's synthetic chair as a turnable 3D view. One pcv
 * bundle for the <pc-view>, whose frames are a scan line passing down the chair, and the still
 * picture the viewer shows before it is drawn (or without JavaScript), at the same opening view.
 */
import { encode } from "../../site/assets/js/pc-view/decode.js";
import { DEFAULT_VIEW, project } from "../../site/assets/js/pc-view/camera.js";
import { decodeArray } from "./edge-cases.mjs";
import { colours, element, svgDocument } from "./svg.mjs";

/** The plain background every figure gets; the still leaves it out, to sit on the figure's band. */
const backdrop = (width, height) => `${element("rect", { width, height, fill: colours.surface })}\n`;

/** Frames of the scan: the first shows nothing read yet, the last the whole chair. */
export const SCAN_FRAMES = 10;

/** The still's size: the viewer's 4:3 box. */
const [WIDTH, HEIGHT] = [600, 450];

/**
 * The chair's points turned z up (the stored chair has y up), centred and scaled into the unit
 * sphere as the viewer expects, with which points are floor.
 * @param {object} chair - the explorer's synthetic chair bundle (JSON).
 * @returns {{ positions: Float32Array, floor: boolean[] }} positions x,y,z interleaved.
 */
export function chairPoints(chair) {
  const flat = decodeArray(chair.arrays[chair.raw.positions]);
  const floor = decodeArray(chair.arrays[chair.raw.background]).map(Boolean);
  const count = flat.length / 3;
  // A quarter turn about x: stored y becomes up, stored z points away; handedness is kept.
  const turned = Array.from({ length: count }, (_, i) => [flat[3 * i], -flat[3 * i + 2], flat[3 * i + 1]]);
  const centre = [0, 1, 2].map((axis) => {
    const values = turned.map((point) => point[axis]);
    return (Math.min(...values) + Math.max(...values)) / 2;
  });
  const radius = Math.max(...turned.map((point) => Math.hypot(...point.map((v, axis) => v - centre[axis]))));
  const positions = new Float32Array(count * 3);
  turned.forEach((point, i) =>
    point.forEach((v, axis) => (positions[3 * i + axis] = (v - centre[axis]) / radius)),
  );
  return { positions, floor };
}

/**
 * The pcv bundle: one category channel whose frames read the chair from the top down. A point
 * not read yet is drawn like the floor, faint and grey, so the chair fills in as the line passes.
 * @param {object} chair - the explorer's synthetic chair bundle (JSON).
 * @returns {Buffer} the file.
 */
export function openingBundle(chair) {
  const { positions, floor } = chairPoints(chair);
  const heights = floor.map((_, i) => positions[3 * i + 2]);
  const [low, high] = [Math.min(...heights), Math.max(...heights)];
  const frames = Array.from({ length: SCAN_FRAMES }, (_, frame) => {
    const line = high - ((high - low) * frame) / (SCAN_FRAMES - 1);
    // The first frame reads nothing; each next one, every point at or above its line.
    return Uint8Array.from(heights, (height, i) => (floor[i] || frame === 0 || height < line ? 1 : 0));
  });
  const channel = { name: "scan", kind: "category", title: "The scan", labels: ["chair", "floor"], frames };
  return Buffer.from(encode({ positions, channels: [{ ...channel, muted: [1] }], meta: { class: "chair" } }));
}

/**
 * The still: the chair at the viewer's opening view, far points first, the floor faint, on no
 * background of its own, so it matches the band in both themes.
 * @param {object} chair - the explorer's synthetic chair bundle (JSON).
 * @returns {string} the SVG.
 */
export function openingStill(chair) {
  const { positions, floor } = chairPoints(chair);
  const screen = project(positions, DEFAULT_VIEW, WIDTH, HEIGHT);
  const order = floor.map((_, i) => i).sort((a, b) => screen.depth[b] - screen.depth[a]);
  const dots = (keep, colour, width) =>
    element("path", {
      d: order
        .filter(keep)
        .map((i) => `M${Math.round(screen.x[i])},${Math.round(screen.y[i])}h0`)
        .join(""),
      stroke: colour,
      "stroke-width": width,
      "stroke-linecap": "round",
    });
  const svg = svgDocument(
    {
      width: WIDTH,
      height: HEIGHT,
      title: "A chair as a point cloud",
      description: `A made-up chair drawn as ${floor.length.toLocaleString("en-US")} points on a patch of floor, seen from the front left and a little above.`,
    },
    [dots((i) => floor[i], colours.floor, 3), dots((i) => !floor[i], colours.series[0], 4)],
  );
  return svg.replace(backdrop(WIDTH, HEIGHT), "");
}
