/**
 * The opening figure of part 1: the task in one picture. The explorer's
 * synthetic chair, drawn as its raw points, goes into the classifier, which
 * answers with one of the 15 class names.
 */
import { decodeArray } from "./edge-cases.mjs";
import { colours, count, element, svgDocument, text } from "./svg.mjs";

/** The 15 ScanObjectNN classes, in the order the post lists them. */
export const CLASSES = [
  "bag",
  "bin",
  "box",
  "cabinet",
  "chair",
  "desk",
  "display",
  "door",
  "shelf",
  "table",
  "bed",
  "pillow",
  "sink",
  "sofa",
  "toilet",
];

/** Draws points as round zero-length strokes, one path, so 2,048 points stay a short file. */
const dots = (points, colour, width = 2.6) =>
  element("path", {
    d: points.map(([x, y]) => `M${x.toFixed(1)},${y.toFixed(1)}h0`).join(""),
    stroke: colour,
    "stroke-width": width,
    "stroke-linecap": "round",
  });

/**
 * The task: a point cloud in, a class name out.
 * @param {object} chair - the explorer's synthetic chair bundle (JSON).
 * @returns {string} the SVG.
 */
export function problemFigure(chair) {
  const flat = decodeArray(chair.arrays[chair.raw.positions]);
  const background = decodeArray(chair.arrays[chair.raw.background]);
  // The stored chair has y up; a slight oblique view shows its seat, back and legs at once.
  const scale = 140;
  const project = (i) => {
    const [x, y, z] = [flat[3 * i], flat[3 * i + 1], flat[3 * i + 2]];
    return [110 + (x + 0.45 * z) * scale, 225 - (y - 0.25 * z) * scale];
  };
  const indices = Array.from({ length: flat.length / 3 }, (_, i) => i);
  const object = indices.filter((i) => !background[i]).map(project);
  const floor = indices.filter((i) => background[i]).map(project);
  const [teal, orange] = colours.series;
  const arrow = (x) =>
    element("path", {
      d: `M${x},140 h34 m-8,-6 l8,6 l-8,6`,
      fill: "none",
      stroke: colours.muted,
      "stroke-width": 2,
    });
  const classList = CLASSES.map((name, row) => {
    const y = 42 + row * 15.5;
    const picked = name === "chair";
    return text(430, y, picked ? `${name}  ✓` : name, {
      "font-size": picked ? 14 : 12,
      fill: picked ? orange : colours.muted,
      ...(picked ? { "font-weight": 700 } : {}),
    });
  });
  const body = [
    text(20, 24, "Input: a point cloud", { "font-weight": 700, "font-size": 15 }),
    dots(floor, colours.grid),
    dots(object, teal),
    text(20, 268, `${count(flat.length / 3)} points, each just (x, y, z)`, {
      "font-size": 13,
      fill: colours.muted,
    }),
    arrow(222),
    element("rect", { x: 264, y: 108, width: 116, height: 64, rx: 10, fill: "#eef7f5", stroke: teal }),
    text(322, 136, "classifier", { "font-weight": 700, "text-anchor": "middle" }),
    text(322, 156, "(trained)", { "font-size": 12, fill: colours.muted, "text-anchor": "middle" }),
    arrow(386),
    text(430, 24, "Output: one of 15 classes", { "font-weight": 700, "font-size": 15 }),
    ...classList,
  ];
  return svgDocument(
    {
      width: 640,
      height: 290,
      title: "The task: name the object a point cloud shows",
      description:
        "A synthetic chair drawn as 2,048 points, each only a position, goes into a trained classifier, which answers with one of 15 class names: bag, bin, box, cabinet, chair, desk, display, door, shelf, table, bed, pillow, sink, sofa, toilet. Here it answers chair.",
    },
    body,
  );
}
