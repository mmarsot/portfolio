/**
 * The opening figure of part 2: the test objects on the fine-tuned network's map at a few layers
 * in a row, from its first stage to its class scores, each dot in its class's colour, so a reader
 * follows the features through the network. One outlier is ringed on every map, and a line runs
 * from its ring on the last map to a frame under the strip, with its true label and the network's
 * prediction: the page lays the 3D scan of that object over the frame (VIEWER_FRAME). Every dot is
 * a place the published map bundle holds; no scan is drawn.
 */
import { decodeArray } from "./edge-cases.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

/** The plain background every figure gets; this one leaves it out, to sit on the page itself. */
const backdrop = (width, height) => `${element("rect", { width, height, fill: colours.surface })}\n`;

/** The layers shown, in the network's order, with the names the post gives them. */
export const OPENING_LAYERS = [
  ["stage_0", "Stage 0"],
  ["stage_2", "Stage 2"],
  ["stage_4", "Stage 4"],
  ["logits", "Class scores"],
];

/** The outlier ringed, by its case number in the post: the table taken for a desk. */
export const OPENING_CASE = 3;

const MAP = 210;
const GAP = 40;
const TOP = 34;
const WIDTH = OPENING_LAYERS.length * (MAP + GAP) - GAP + 20;
/** The panel under the last two maps: the scan's frame on its left, the labels on its right. */
const PANEL = { x: 500, y: TOP + MAP + 26, width: WIDTH - 510, height: 210 };
const HEIGHT = PANEL.y + PANEL.height + 6;

/**
 * Where the page lays the 3D scan, in the figure's own units (a 4:3 box, like the scan's still),
 * and the figure's size: site/assets/css/opening-map.css places the viewer from these.
 */
export const VIEWER_FRAME = { x: PANEL.x + 10, y: PANEL.y + 10, width: 252, height: 189 };
export const OPENING_SIZE = { width: WIDTH, height: HEIGHT };

/** One dot's outline in its class's marker (circle, triangle or square), as path commands. */
function dot(x, y, marker) {
  const size = 2.6;
  const n = (value) => value.toFixed(0);
  if (marker === "triangle") {
    return `M${n(x)} ${n(y - size * 1.15)}L${n(x + size)} ${n(y + size * 0.75)}H${n(x - size)}Z`;
  }
  if (marker === "square") {
    const side = size * 1.7;
    return `M${n(x - side / 2)} ${n(y - side / 2)}h${n(side)}v${n(side)}h${n(-side)}Z`;
  }
  return `M${n(x - size)} ${n(y)}a${size} ${size} 0 1 0 ${2 * size} 0a${size} ${size} 0 1 0 ${-2 * size} 0`;
}

/**
 * The fine-tuned network's map at each shown layer: every test object's place, its class, where
 * the ringed outlier sits, and how well the classes separate there.
 * @param {object} bundle - the published map bundle (layers-obj_bg.json).
 * @param {object} cases - part-2-edge-cases.json.
 * @returns {{ classes: object[], labels: number[], maps: { key: string, name: string, places: number[][], ring: number[], knn: number, silhouette: number }[] }}
 */
export function openingMapData(bundle, cases) {
  const labels = decodeArray(bundle.arrays[bundle.labels]).map(Math.round);
  const maps = OPENING_LAYERS.map(([key, name]) => {
    const layer = bundle.layers.find((entry) => entry.key === key).after;
    const flat = decodeArray(bundle.arrays[layer.positions]);
    const at = cases.layers.indexOf(key);
    return {
      key,
      name,
      places: labels.map((_, i) => [flat[2 * i], flat[2 * i + 1]]),
      ring: cases.cases[OPENING_CASE - 1].map.after[at],
      knn: layer.knn,
      silhouette: layer.silhouette,
    };
  });
  return { classes: bundle.classes, labels, maps };
}

/** The outlier's ring: dark ink with a light halo, so it reads over any class's dots. */
function ringMark([x, y]) {
  const ring = { cx: x, cy: y, r: 7, fill: "none" };
  return [
    element("circle", { ...ring, stroke: colours.faint, "stroke-width": 4.5 }),
    element("circle", { ...ring, stroke: colours.text, "stroke-width": 2 }),
  ];
}

/** The panel: the scan's frame, the line from the last ring to it, and the two labels. */
function panelMarks(edge, [ringX, ringY]) {
  const frame = VIEWER_FRAME;
  // The line ends on the panel's edge, just above the scan's top right corner.
  const [toX, toY] = [frame.x + frame.width, PANEL.y];
  const away = Math.atan2(toY - ringY, toX - ringX);
  const labelX = frame.x + frame.width + 22;
  const middle = PANEL.y + PANEL.height / 2;
  const label = (y, name, value, fill) => [
    text(labelX, y, name, { fill: colours.muted, "font-size": 13 }),
    text(labelX, y + 26, value, { fill, "font-size": 22, "font-weight": 700 }),
  ];
  return [
    element("rect", { ...PANEL, rx: 10, fill: colours.surface, stroke: colours.grid }),
    element("line", {
      x1: ringX + 8 * Math.cos(away),
      y1: ringY + 8 * Math.sin(away),
      x2: toX,
      y2: toY,
      stroke: colours.text,
      "stroke-width": 1.4,
    }),
    ...label(middle - 44, "True label", edge.true, colours.text),
    ...label(middle + 18, "Prediction", edge.predicted.after, colours.dropped),
  ];
}

/**
 * The figure: one square map per shown layer, left to right, an arrow between each.
 * @param {object} bundle - the published map bundle.
 * @param {object} cases - part-2-edge-cases.json.
 * @returns {string} the SVG.
 */
export function openingMapFigure(bundle, cases) {
  const { classes, labels, maps } = openingMapData(bundle, cases);
  const body = [];
  let lastRing = [0, 0];
  maps.forEach(({ name, places, ring }, index) => {
    const left = 10 + index * (MAP + GAP);
    const xs = places.map((place) => place[0]);
    const ys = places.map((place) => place[1]);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const pad = 16;
    const scale = (MAP - 2 * pad) / Math.max(maxX - minX, maxY - minY);
    const toX = (x) => left + MAP / 2 + (x - (minX + maxX) / 2) * scale;
    const toY = (y) => TOP + MAP / 2 + ((minY + maxY) / 2 - y) * scale;
    body.push(element("rect", { x: left, y: TOP, width: MAP, height: MAP, rx: 10, fill: colours.faint }));
    body.push(
      text(left + MAP / 2, TOP - 12, name, { "text-anchor": "middle", "font-weight": 700, "font-size": 15 }),
    );
    // One path per class, so the file holds a few lines rather than one per object.
    classes.forEach(({ colour, marker }, classIndex) => {
      const outlines = places.flatMap(([x, y], i) =>
        labels[i] === classIndex ? [dot(toX(x), toY(y), marker)] : [],
      );
      body.push(`<path fill="${colour}" d="${outlines.join("")}"/>`);
    });
    lastRing = [toX(ring[0]), toY(ring[1])];
    body.push(...ringMark(lastRing));
    if (index > 0) {
      const arrowX = left - GAP / 2;
      const arrowY = TOP + MAP / 2;
      body.push(
        element("path", {
          d: `M${arrowX - 12} ${arrowY}h22m-7 -6l7 6l-7 6`,
          fill: "none",
          stroke: colours.muted,
          "stroke-width": 1.8,
        }),
      );
    }
  });
  body.push(...panelMarks(cases.cases[OPENING_CASE - 1], lastRing));
  const svg = svgDocument(
    {
      width: WIDTH,
      height: HEIGHT,
      title: "The test objects on the network's map, layer after layer",
      description:
        "Four maps of the 581 test objects in the fine-tuned network, at stage 0, stage 2, stage 4 and the class scores, one dot per object in its class's colour. At stage 0 the classes are mixed; layer after layer they gather into separate groups. One outlier, a table, is ringed on every map: it ends among the desks. A line joins its last ring to a panel with its 3D scan, its true label, table, and the network's prediction, desk.",
    },
    body,
  );
  return svg.replace(backdrop(WIDTH, HEIGHT), "");
}
