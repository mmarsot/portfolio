/**
 * The post's 2D sketches of voxels, ordering and pooling, each drawn
 * on made-up points from a fixed seed. They flatten a 3D step to 2D so a
 * reader can count what happens; no dataset point is used.
 */
import { colours, count, element, seededRandom, svgDocument, text } from "./svg.mjs";

/** Voxels: in each occupied square only the first point is kept. */
export function voxelSketch() {
  const random = seededRandom(7);
  const cell = 45;
  const origin = 15;
  const body = [];
  for (let i = 0; i <= 6; i++) {
    const at = origin + i * cell;
    body.push(element("line", { x1: at, y1: origin, x2: at, y2: origin + 6 * cell, stroke: colours.grid }));
    body.push(element("line", { x1: origin, y1: at, x2: origin + 6 * cell, y2: at, stroke: colours.grid }));
  }
  const points = Array.from({ length: 36 }, () => {
    const t = random();
    const y = 215 - 150 * Math.sin(t * 2.6) * 0.8 + (random() - 0.5) * 22;
    return [22 + t * 256, Math.max(20, Math.min(280, y))];
  });
  const seen = new Set();
  const marks = [];
  for (const [x, y] of points) {
    const key = `${Math.floor((x - origin) / cell)},${Math.floor((y - origin) / cell)}`;
    if (seen.has(key)) {
      const d = `M${x - 4},${y - 4} L${x + 4},${y + 4} M${x + 4},${y - 4} L${x - 4},${y + 4}`;
      marks.push(element("path", { d, stroke: colours.dropped, "stroke-width": 2.2 }));
      continue;
    }
    seen.add(key);
    const [cx, cy] = key.split(",").map((v) => origin + Number(v) * cell);
    body.push(element("rect", { x: cx, y: cy, width: cell, height: cell, fill: colours.faint }));
    marks.push(element("circle", { cx: x, cy: y, r: 5, fill: colours.kept }));
  }
  body.push(...marks);
  const dropped = points.length - seen.size;
  body.push(
    element("circle", { cx: 24, cy: 312, r: 5, fill: colours.kept }),
    text(36, 317, "kept: the first point in its square", { "font-size": 13 }),
    element("path", { d: "M20,332 L28,340 M28,332 L20,340", stroke: colours.dropped, "stroke-width": 2.2 }),
    text(36, 341, `dropped: shared a square (${dropped} of ${points.length})`, { "font-size": 13 }),
  );
  return svgDocument(
    {
      width: 300,
      height: 356,
      title: "Voxels keep one point per cube",
      description: `A 6 by 6 grid over ${points.length} made-up points along a curved surface. ${seen.size} are kept, one per occupied square; ${dropped} that share a square with a kept point are dropped.`,
    },
    body,
  );
}

/** The 2D z-order (Morton) place of a cell on a 4 by 4 grid. */
const morton = (x, y) =>
  [0, 1].reduce((m, bit) => m | (((x >> bit) & 1) << (2 * bit)) | (((y >> bit) & 1) << (2 * bit + 1)), 0);

/** Ordering: a z-order path numbers the cells; the list is cut into groups. */
export function orderingSketch() {
  const size = 66;
  const origin = 18;
  const cells = [];
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) cells.push({ x, y, place: morton(x, y) });
  cells.sort((a, b) => a.place - b.place);
  const centre = ({ x, y }) => [origin + x * size + size / 2, origin + (3 - y) * size + size / 2];
  const [teal, orange] = colours.series;
  const body = cells.map((c) =>
    element("rect", {
      x: origin + c.x * size,
      y: origin + (3 - c.y) * size,
      width: size,
      height: size,
      fill: c.place < 8 ? "#d7efe9" : "#fbe3d6",
      stroke: colours.surface,
      "stroke-width": 2,
    }),
  );
  body.push(
    element("polyline", {
      points: cells.map((c) => centre(c).join(",")).join(" "),
      fill: "none",
      stroke: colours.muted,
      "stroke-width": 2,
    }),
  );
  for (const c of cells) {
    const [cx, cy] = centre(c);
    body.push(element("circle", { cx, cy, r: 13, fill: c.place < 8 ? teal : orange }));
    body.push(
      text(cx, cy + 5, String(c.place), { "text-anchor": "middle", "font-weight": 700, fill: "#ffffff" }),
    );
  }
  body.push(
    text(18, 312, "Numbers: place in the list.", { "font-size": 13 }),
    text(18, 332, "Teal: group 1 (places 0–7) · orange: group 2", { "font-size": 13 }),
  );
  return svgDocument(
    {
      width: 300,
      height: 346,
      title: "Ordering puts the cubes in a list",
      description:
        "A 4 by 4 grid. A z-shaped path visits every square once and numbers them 0 to 15, so squares close in the list are close in space. The list is cut into two groups of 8, teal and orange; the model uses groups of 1,024.",
    },
    body,
  );
}

/** Pooling: every 2 by 2 block of occupied cells becomes one row at their mean. */
export function poolingSketch() {
  const random = seededRandom(11);
  const fine = 33;
  const origin = 18;
  const body = [];
  for (let i = 0; i <= 8; i++) {
    const at = origin + i * fine;
    const style = i % 2 ? { stroke: colours.grid } : { stroke: colours.muted, "stroke-width": 1.6 };
    body.push(element("line", { x1: at, y1: origin, x2: at, y2: origin + 8 * fine, ...style }));
    body.push(element("line", { x1: origin, y1: at, x2: origin + 8 * fine, y2: at, ...style }));
  }
  const blocks = new Map();
  let rows = 0;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      if (Math.abs(Math.hypot(x - 3.5, y - 3.5) - 2.6) > 1.1 || random() < 0.2) continue;
      rows++;
      const point = [origin + x * fine + fine / 2, origin + y * fine + fine / 2];
      const key = `${x >> 1},${y >> 1}`;
      blocks.set(key, [...(blocks.get(key) ?? []), point]);
      // Neighbouring blocks get different colours, so each block's rows read as one group.
      const hue = colours.series[((x >> 1) + 2 * (y >> 1)) % 3];
      body.push(element("circle", { cx: point[0], cy: point[1], r: 4.5, fill: hue }));
    }
  }
  for (const list of blocks.values()) {
    const mean = [0, 1].map((axis) => list.reduce((sum, p) => sum + p[axis], 0) / list.length);
    body.push(
      element("circle", {
        cx: mean[0],
        cy: mean[1],
        r: 7,
        fill: "#ffffff",
        stroke: colours.text,
        "stroke-width": 2,
      }),
    );
  }
  body.push(
    text(18, 312, `Small dots: ${count(rows)} rows at the fine level.`, { "font-size": 13 }),
    text(18, 332, `White: ${blocks.size} rows, one per bold block.`, { "font-size": 13 }),
  );
  return svgDocument(
    {
      width: 300,
      height: 346,
      title: "Pooling merges each block into one row",
      description: `An 8 by 8 grid with ${rows} occupied squares in a ring. Each bold 2 by 2 block merges its rows into one row at their mean position, drawn white: ${rows} rows become ${blocks.size}.`,
    },
    body,
  );
}
