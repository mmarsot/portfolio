/**
 * The structure figure of the "Compressing GLiNER" post: a made-up text and one label go through the
 * word table, the twelve layers of the encoder and the head, and come out as a marked name. The word
 * table and the layers keep the colours they have in the post's other figures.
 */
import { colours, element, svgDocument, text } from "./svg.mjs";

const WIDTH = 380;
const TABLE = colours.series[0];
const LAYERS = colours.series[1];
const LEFT = 8;
const COLUMN = 214;
const NOTES = 238;
const bold = { "font-weight": 700 };
const quiet = { "font-size": 13, fill: colours.muted };
const middle = { "text-anchor": "middle" };

/** The label asked for, then the words of the text; the last two are the name to find. */
const PIECES = ["name", "Call", "Claire", "Dubois"];
const SLOT = COLUMN / PIECES.length;
const centre = (index) => LEFT + (index + 0.5) * SLOT;

/** One short arrow under each piece, from one part of the model to the next. */
const arrows = (top) =>
  PIECES.map((_, index) =>
    element("path", {
      d: `M${centre(index)} ${top} v14 m-4 -5 l4 5 l4 -5`,
      fill: "none",
      stroke: colours.muted,
      "stroke-width": 1.5,
    }),
  );

/** The words as boxes; the label is outlined apart from the text. */
function pieces(top) {
  return PIECES.flatMap((piece, index) => [
    element("rect", {
      x: LEFT + index * SLOT + 2,
      y: top,
      width: SLOT - 4,
      height: 26,
      rx: 6,
      fill: index === 0 ? colours.surface : colours.faint,
      stroke: colours.muted,
      "stroke-width": index === 0 ? 1.5 : 0,
    }),
    text(centre(index), top + 18, piece, { ...middle, "font-size": 13 }),
  ]);
}

/** The word table: many rows, of which one per piece is read. */
function wordTable(top) {
  const rows = 14;
  const read = [2, 5, 9, 12];
  return Array.from({ length: rows }, (_, row) =>
    element("rect", {
      x: LEFT,
      y: top + row * 7,
      width: COLUMN,
      height: 5,
      fill: TABLE,
      "fill-opacity": read.includes(row) ? 1 : 0.3,
    }),
  );
}

/** The encoder's twelve layers, each an attention part and a dense part. */
const layerStack = (top) =>
  Array.from({ length: 12 }, (_, layer) => [
    element("rect", { x: LEFT, y: top + layer * 13, width: COLUMN / 3 - 1, height: 10, fill: LAYERS }),
    element("rect", {
      x: LEFT + COLUMN / 3 + 1,
      y: top + layer * 13,
      width: (COLUMN * 2) / 3 - 1,
      height: 10,
      fill: LAYERS,
    }),
  ]).flat();

/** Notes to the right of a part: its name, then what it does. */
const notes = (top, name, ...lines) => [
  text(NOTES, top, name, bold),
  ...lines.map((line, index) => text(NOTES, top + 19 + index * 18, line, quiet)),
];

/** @returns {string} the SVG. */
export function structureFigure({ files }) {
  const [original] = files;
  return svgDocument(
    {
      width: WIDTH,
      height: 442,
      title: "How GLiNER2 goes from a text to a marked name",
      description: `The label "name" and the text "Call Claire Dubois" enter together. The word table, ${original.table} MB, gives each piece its row of 768 numbers. Twelve layers, each an attention part and a dense part, then the head, ${original.layers} MB in all, multiply them. Out comes "Claire Dubois", marked as a name.`,
    },
    [
      ...pieces(10),
      ...notes(22, "Label and text"),
      ...arrows(41),
      ...wordTable(62),
      ...notes(80, "Word table", "reads one row", "per word piece", `${original.table} MB`),
      ...arrows(164),
      ...layerStack(185),
      ...notes(212, "12 layers", "attention (left),", "then dense (right)"),
      element("rect", { x: LEFT, y: 349, width: COLUMN, height: 28, fill: LAYERS }),
      ...notes(361, "Head", "scores the words"),
      text(NOTES, 306, `${original.layers} MB with the head`, quiet),
      ...arrows(382),
      text(centre(1), 420, "Call", { ...middle, "font-size": 13 }),
      element("rect", {
        x: LEFT + 2 * SLOT + 2,
        y: 402,
        width: 2 * SLOT - 4,
        height: 26,
        rx: 6,
        fill: colours.text,
      }),
      text(LEFT + 3 * SLOT, 420, "Claire Dubois", {
        ...middle,
        ...bold,
        "font-size": 13,
        fill: colours.surface,
      }),
      text(NOTES, 420, "marked as a name"),
    ],
  );
}
