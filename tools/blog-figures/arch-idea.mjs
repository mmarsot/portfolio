/**
 * The idea behind the encoder (Point Transformer V3, which Utonia builds on),
 * as one loop of four moves on a made-up 4 by 4 patch of occupied cubes:
 * order the cubes along a path, cut the list into groups, let each row attend
 * to its group, then pool into bigger cubes and start again one level up.
 */
import { colours, element, svgDocument, text } from "./svg.mjs";

/** The z-shaped path over a 4 by 4 grid, as [column, row] in visiting order. */
const Z_PATH = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((i) => {
  const bit = (n) => (i >> n) & 1;
  return [bit(0) + 2 * bit(2), bit(1) + 2 * bit(3)];
});

const arrow = (x, y) =>
  element("path", {
    d: `M${x},${y} h22 m-7,-5 l7,5 l-7,5`,
    fill: "none",
    stroke: colours.muted,
    "stroke-width": 2,
  });

/** A stage: its frame, number and name, and a one-line note under the sketch. */
const stage = (x, title, line) => [
  element("rect", { x, y: 40, width: 130, height: 170, rx: 10, fill: "none", stroke: colours.grid }),
  text(x + 65, 62, title, { "font-weight": 700, "text-anchor": "middle" }),
  text(x + 65, 196, line, { "font-size": 11, fill: colours.muted, "text-anchor": "middle" }),
];

/** @returns {string} the SVG. */
export function archIdeaFigure() {
  const [teal, orange, violet] = colours.series;
  const cell = 22;
  const body = [text(20, 24, "One level of the encoder", { "font-weight": 700, "font-size": 15 })];

  // 1. Order: a path visits every occupied cube once.
  const ox = 26;
  const centre = ([c, r]) => [ox + 21 + c * cell + cell / 2, 78 + r * cell + cell / 2];
  body.push(...stage(ox, "1 · Order", "cubes become a list"));
  for (const [c, r] of Z_PATH) {
    body.push(
      element("rect", {
        x: ox + 21 + c * cell,
        y: 78 + r * cell,
        width: cell,
        height: cell,
        fill: colours.faint,
        stroke: colours.grid,
      }),
    );
  }
  body.push(
    element("path", {
      d: `M${Z_PATH.map((p) => centre(p).join(",")).join("L")}`,
      fill: "none",
      stroke: teal,
      "stroke-width": 2,
    }),
  );

  // 2. Group: the list is cut into groups of equal length (1,024 rows in the real encoder).
  const gx = 186;
  body.push(...stage(gx, "2 · Group", "cut into groups"));
  for (let i = 0; i < 16; i++) {
    const [x, y] = [gx + 9 + (i % 8) * 14, 100 + Math.floor(i / 8) * 40];
    body.push(element("rect", { x, y, width: 12, height: 12, rx: 2, fill: i < 8 ? teal : violet }));
  }
  body.push(text(gx + 65, 92, "group A", { "font-size": 11, fill: teal, "text-anchor": "middle" }));
  body.push(text(gx + 65, 132, "group B", { "font-size": 11, fill: violet, "text-anchor": "middle" }));

  // 3. Attend: each row looks at the rows of its own group, and only those.
  const ax = 346;
  body.push(...stage(ax, "3 · Attend", "rows read their group"));
  const slots = Array.from({ length: 8 }, (_, i) => ax + 15 + i * 14);
  for (const [i, x] of slots.entries()) {
    body.push(element("rect", { x, y: 150, width: 12, height: 12, rx: 2, fill: i === 2 ? orange : teal }));
  }
  for (const [i, x] of slots.entries()) {
    if (i === 2) continue;
    const [from, to] = [slots[2] + 6, x + 6];
    const height = 12 + Math.abs(i - 2) * 9;
    body.push(
      element("path", {
        d: `M${from},148 Q${(from + to) / 2},${148 - height} ${to},148`,
        fill: "none",
        stroke: orange,
        "stroke-width": 1.3,
      }),
    );
  }

  // 4. Pool: each 2 by 2 block of cubes merges into one cube twice as wide.
  const px = 506;
  body.push(...stage(px, "4 · Pool", "merge, zoom out"));
  for (const [c, r] of Z_PATH) {
    body.push(
      element("rect", {
        x: px + 21 + c * cell,
        y: 78 + r * cell,
        width: cell,
        height: cell,
        fill: colours.faint,
        stroke: colours.grid,
      }),
    );
  }
  for (const c of [0, 2]) {
    for (const r of [0, 2]) {
      const [x, y] = [px + 21 + c * cell, 78 + r * cell];
      body.push(
        element("rect", {
          x,
          y,
          width: 2 * cell,
          height: 2 * cell,
          fill: "none",
          stroke: colours.text,
          "stroke-width": 2,
        }),
      );
      body.push(element("circle", { cx: x + cell, cy: y + cell, r: 5, fill: teal }));
    }
  }

  body.push(arrow(159, 125), arrow(319, 125), arrow(479, 125));
  // The loop back: pooling hands a smaller list to the next level, which orders it again.
  body.push(
    element("path", {
      d: "M571,214 v18 H91 v-14 m-5,7 l5,-7 l5,7",
      fill: "none",
      stroke: colours.muted,
      "stroke-width": 2,
    }),
  );
  body.push(
    text(331, 250, "next level: fewer, bigger cubes (4 times, up to 16 times the voxel size)", {
      "font-size": 12,
      fill: colours.muted,
      "text-anchor": "middle",
    }),
  );
  body.push(
    text(331, 276, "after the last level: average all rows → 432 numbers → head → 15 class scores", {
      "font-size": 12,
      fill: colours.text,
      "text-anchor": "middle",
    }),
  );

  return svgDocument(
    {
      width: 662,
      height: 292,
      title: "The idea behind the encoder",
      description:
        "One level of the encoder in four moves on a sketch of 16 cubes. 1, Order: a z-shaped path visits every cube, turning them into a list. 2, Group: the list is cut into groups. 3, Attend: each row looks at the rows of its own group. 4, Pool: each 2 by 2 block merges into one bigger cube. An arrow loops back: the next level starts again with fewer, bigger cubes, four times. After the last level, all rows are averaged into 432 numbers and a head gives 15 class scores.",
    },
    body,
  );
}
