/**
 * The three ScanObjectNN variants on one object, in the post's order: the
 * explorer's synthetic chair alone (OBJ_ONLY), with its floor (OBJ_BG), and as one perturbed
 * copy (PB_T50_RS: shifted, turned about the vertical and scaled).
 */
import { decodeArray } from "./edge-cases.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

/** The perturbation drawn for the PB_T50_RS panel: a turn about y (up), a scale and a shift. */
const PERTURBATION = { degrees: 50, scale: 0.85, shift: [0.25, 0, 0.1] };

/** Points as round zero-length strokes, one path per colour. */
const dots = (points, colour) =>
  element("path", {
    d: points.map(([x, y]) => `M${x.toFixed(1)},${y.toFixed(1)}h0`).join(""),
    stroke: colour,
    "stroke-width": 2.2,
    "stroke-linecap": "round",
  });

/**
 * @param {object} chair - the explorer's synthetic chair bundle (JSON).
 * @returns {string} the SVG.
 */
export function variantsFigure(chair) {
  const flat = decodeArray(chair.arrays[chair.raw.positions]);
  const background = decodeArray(chair.arrays[chair.raw.background]);
  const points = Array.from({ length: flat.length / 3 }, (_, i) => flat.slice(3 * i, 3 * i + 3));
  const { degrees, scale, shift } = PERTURBATION;
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  const perturb = ([x, y, z]) => [
    (x * cos + z * sin) * scale + shift[0],
    y * scale + shift[1],
    (-x * sin + z * cos) * scale + shift[2],
  ];
  // The stored chair has y up; the same slight oblique view as the opening figure.
  const view =
    (cx) =>
    ([x, y, z]) => [cx + (x + 0.45 * z) * 110, 225 - (y - 0.25 * z) * 110];
  const split = (list, keep) => list.filter((_, i) => keep(Boolean(background[i])));
  const [teal] = colours.series;
  // The floor is drawn darker than the grid colour so a reader sees it is part of the input.
  const floor = colours.floor;
  const panel = (cx, title, line, list, withFloor, ghost = []) => [
    text(cx, 24, title, { "font-weight": 700, "text-anchor": "middle" }),
    text(cx, 262, line, { "font-size": 12, fill: colours.muted, "text-anchor": "middle" }),
    ...(ghost.length ? [dots(ghost.map(view(cx - 10)), colours.faint)] : []),
    ...(withFloor ? [dots(split(list, (bg) => bg).map(view(cx - 10)), floor)] : []),
    dots(split(list, (bg) => !bg).map(view(cx - 10)), teal),
  ];
  return svgDocument(
    {
      width: 640,
      height: 280,
      title: "One object in the three ScanObjectNN variants",
      description:
        "The same synthetic chair three times. OBJ_ONLY: the chair alone. OBJ_BG: the chair with the floor the scanner caught. PB_T50_RS: the chair with its floor, shifted, turned about the vertical and scaled, over a pale copy of where it was.",
    },
    [
      ...panel(110, "OBJ_ONLY", "the object alone", points, false),
      ...panel(320, "OBJ_BG", "the object and its background", points, true),
      // The unperturbed chair stays as a pale ghost, so the shift, turn and scale show.
      ...panel(530, "PB_T50_RS", "OBJ_BG, shifted, turned and scaled", points.map(perturb), true, points),
    ],
  );
}
