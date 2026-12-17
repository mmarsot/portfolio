/**
 * The model diagram: from the prepared rows through the encoder's five levels
 * to the latent and the class scores. Widths and sizes come from the
 * pointcloud-xai docs (docs/architecture/model.md); row counts are the
 * synthetic chair's, read from its explorer bundle.
 */
import { colours, count, element, svgDocument, text } from "./svg.mjs";

const WIDTHS = [36, 72, 144, 288, 432];
const SIZES = ["1 cm", "2 cm", "4 cm", "8 cm", "16 cm"];

/** A rounded box with one or two centred lines of text. */
function box(y, height, lines, fill = colours.faint) {
  const out = [element("rect", { x: 20, y, width: 340, height, rx: 10, fill, stroke: colours.grid })];
  lines.forEach((line, i) => {
    const style = i === 0 ? { "font-weight": 700 } : { "font-size": 13, fill: colours.muted };
    out.push(text(190, y + 22 + i * 19, line, { "text-anchor": "middle", ...style }));
  });
  return out;
}

/** A downward arrow between two boxes, with an optional label beside it. */
function arrow(y, label) {
  const out = [
    element("path", {
      d: `M190,${y} v18 m-6,-7 l6,7 l6,-7`,
      fill: "none",
      stroke: colours.muted,
      "stroke-width": 2,
    }),
  ];
  if (label) out.push(text(202, y + 14, label, { "font-size": 13, fill: colours.muted }));
  return out;
}

/** A note in the right margin, pointing left at the part a later post studies. */
const laterNote = (y, lines) => [
  element("path", { d: `M366,${y} h14`, stroke: colours.series[1], "stroke-width": 2 }),
  ...lines.map((line, i) =>
    text(386, y + 5 + i * 17, line, {
      "font-size": 13,
      fill: colours.series[1],
      "font-weight": i ? 400 : 700,
    }),
  ),
];

/**
 * @param {number[]} chairRows - the chair's rows after the voxels and after each pooling level.
 * @returns {string} the SVG.
 */
export function modelDiagram(chairRows) {
  const body = [
    ...box(10, 36, ["2,048 points (x, y, z)"]),
    ...arrow(48, "steps 1 to 7"),
    ...box(70, 56, [`${count(chairRows[0])} rows × 9 numbers`, "position · colour (all zero) · normal"]),
    ...laterNote(98, ["later: which points", "drive the score"]),
    ...arrow(128),
    element("rect", {
      x: 20,
      y: 150,
      width: 340,
      height: 196,
      rx: 10,
      fill: "#eef7f5",
      stroke: colours.series[0],
    }),
    text(190, 172, "Encoder: Utonia-small (pretrained)", { "text-anchor": "middle", "font-weight": 700 }),
  ];
  WIDTHS.forEach((width, level) => {
    const y = 186 + level * 30;
    body.push(text(40, y + 17, `level ${level} · ${SIZES[level]}`, { "font-size": 13 }));
    body.push(
      element("rect", {
        x: 132,
        y: y + 5,
        width: (width / 432) * 96,
        height: 16,
        rx: 4,
        fill: colours.series[0],
      }),
    );
    body.push(
      text(238, y + 17, `${width} ch · ${count(chairRows[level])} rows`, {
        "font-size": 12,
        fill: colours.muted,
      }),
    );
  });
  body.push(
    ...arrow(348, "mean of the last rows"),
    ...box(370, 36, ["Latent: 432 numbers per object"]),
    ...laterNote(388, ["later: the latent space,", "frozen vs fine-tuned"]),
    ...arrow(408),
    ...box(430, 56, ["Head (new): 432 → 256 → 128 → 15", "one score per class"]),
  );
  return svgDocument(
    {
      width: 540,
      height: 496,
      title: "The model, from points to class scores",
      description: `2,048 points become ${count(chairRows[0])} rows of 9 numbers for the synthetic chair. The pretrained Utonia-small encoder has five levels at 1, 2, 4, 8 and 16 cm, with ${WIDTHS.join(", ")} channels; the chair keeps ${chairRows.map(count).join(", ")} rows. The mean of the last level's rows is a 432-number latent, and a new head maps it through 256 and 128 to 15 class scores. Later posts study the latent space and which points drive the score.`,
    },
    body,
  );
}
