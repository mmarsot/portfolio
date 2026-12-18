/**
 * The "why point clouds are hard" figure: four small panels, one per
 * difficulty the post lists (no order, no correspondence, no alignment,
 * uneven sampling), each drawn on made-up 2D chair side outlines.
 */
import { colours, element, seededRandom, svgDocument, text } from "./svg.mjs";

/** Chairs seen from the side, in a unit box, as line segments [x1, y1, x2, y2]. */
const CHAIR = [
  [0, 1, 0, 0],
  [0, 0.45, 0.55, 0.45],
  [0.55, 0.45, 0.55, 0],
];
const LOW_CHAIR = [
  [0, 0.75, 0, 0],
  [0, 0.4, 0.75, 0.4],
  [0.75, 0.4, 0.75, 0],
];

/**
 * Points spread evenly along segments, each nudged by a small seeded jitter, so a few points
 * still read as a chair.
 * @param {number[][]} segments - [x1, y1, x2, y2] in the unit box.
 * @param {number} spacing - distance between points along a segment.
 * @param {() => number} random - the seeded generator.
 * @returns {number[][]} points [x, y].
 */
function along(segments, spacing, random) {
  return segments.flatMap(([x1, y1, x2, y2]) => {
    const steps = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / spacing));
    return Array.from({ length: steps }, (_, i) => {
      const t = (i + 0.5) / steps;
      const jitter = () => (random() - 0.5) * spacing * 0.4;
      return [x1 + t * (x2 - x1) + jitter(), y1 + t * (y2 - y1) + jitter()];
    });
  });
}

/** Places unit-box points in a panel: left x, base line y, size in pixels, turn in degrees. */
function place(points, x0, y0, size, degrees = 0) {
  const turn = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return points.map(([x, y]) => {
    const [cx, cy] = [x - 0.3, y - 0.5];
    return [x0 + (cx * cos - cy * sin + 0.3) * size, y0 - (cx * sin + cy * cos + 0.5) * size];
  });
}

/** Points as round zero-length strokes in one path. */
const dots = (points, colour, width = 5) =>
  element("path", {
    d: points.map(([x, y]) => `M${x.toFixed(1)},${y.toFixed(1)}h0`).join(""),
    stroke: colour,
    "stroke-width": width,
    "stroke-linecap": "round",
  });

/** Small numbers to the right of points. */
const numbers = (points, labels, colour = colours.muted) =>
  points.map(([x, y], i) => text(x + 5, y + 3, labels[i], { "font-size": 10, fill: colour }));

/** A panel's frame, title and one-line explanation. */
const panel = (x, y, title, line) => [
  element("rect", { x, y, width: 300, height: 180, rx: 10, fill: "none", stroke: colours.grid }),
  text(x + 12, y + 22, title, { "font-weight": 700 }),
  text(x + 12, y + 168, line, { "font-size": 12, fill: colours.muted }),
];

/** @returns {string} the SVG. */
export function hardPartsFigure() {
  const random = seededRandom(11);
  const [teal, orange] = colours.series;
  const body = [];

  // No order: the same eight points, numbered in two different orders.
  const few = along(CHAIR, 0.25, random);
  const shuffled = [5, 2, 8, 1, 7, 4, 6, 3];
  const left = place(few, 45, 145, 100);
  const right = place(few, 175, 145, 100);
  body.push(...panel(10, 10, "No order", "same points, any order: still one chair"));
  body.push(
    dots(left, teal),
    ...numbers(
      left,
      few.map((_, i) => String(i + 1)),
    ),
  );
  body.push(dots(right, teal), ...numbers(right, shuffled.map(String)));

  // No correspondence: two chairs; the point with the same index lands on different parts.
  const chairA = place(along(CHAIR, 0.08, random), 365, 145, 100);
  const chairB = place(along(LOW_CHAIR, 0.08, random), 480, 145, 100);
  const marked = [chairA[3], chairB[17]];
  body.push(...panel(330, 10, "No correspondence", "point 17 here is not point 17 there"));
  body.push(dots(chairA, teal), dots(chairB, teal), dots(marked, orange, 9));
  body.push(...numbers(marked, ["17", "17"], orange));

  // No alignment: one chair at three positions, sizes and turns.
  const chair = along(CHAIR, 0.08, random);
  body.push(...panel(10, 200, "No alignment", "same chair, other coordinates every time"));
  body.push(dots(place(chair, 35, 335, 95), teal));
  body.push(dots(place(chair, 140, 345, 60, 35), teal));
  body.push(dots(place(chair, 225, 300, 55, -80), teal));

  // Uneven sampling: dense where the scanner faces the chair, a gap in the back, the floor caught.
  const seat = along(CHAIR.slice(1), 0.035, random);
  const back = along(
    [
      [0, 1, 0, 0.8],
      [0, 0.45, 0, 0],
    ],
    0.12,
    random,
  );
  const floor = Array.from({ length: 18 }, () => [-0.3 + random() * 1.2, -0.03 + 0.03 * random()]);
  body.push(...panel(330, 200, "Uneven sampling", "dense here, missing there, floor caught too"));
  body.push(dots(place(floor, 420, 335, 110), colours.floor));
  body.push(dots(place([...seat, ...back], 420, 335, 110), teal));
  body.push(text(585, 240, "scanner", { "font-size": 11, fill: colours.muted, "text-anchor": "end" }));
  body.push(
    element("path", {
      d: "M570,248 l-30,22 m7,-1 l-7,1 l3,-6",
      fill: "none",
      stroke: colours.muted,
      "stroke-width": 1.5,
    }),
  );

  return svgDocument(
    {
      width: 640,
      height: 390,
      title: "Why point clouds are hard",
      description:
        "Four panels on chairs drawn from the side as points. No order: the same eight points numbered in two different orders are still one chair. No correspondence: point 17 sits on the back of one chair and on the seat of another. No alignment: the same chair at three positions, sizes and turns. Uneven sampling: dense on the seat facing the scanner, a gap in the back, and floor points caught too.",
    },
    body,
  );
}
