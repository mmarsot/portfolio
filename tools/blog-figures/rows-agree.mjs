/**
 * The third figure of part 5: how alike an object's rows are along depth (the share of the rows'
 * variance that lies between objects) and how much of the answer survives shuffling an object's
 * rows among its own cells, at the same places as the first figure. Drawn from part-5-inputs-rows.json.
 */
import { grid, marker, RUN_WORDS } from "./dot-plot.mjs";
import { linear, placeRows, rowLabels, runMarkers } from "./layer-rows.mjs";
import { colours, svgDocument, text } from "./svg.mjs";

const ROW = 22;
const TOP = 104;
const LEFT_A = 116;
const RIGHT_A = 226;
const LEFT_B = 262;
const RIGHT_B = 362;

/**
 * @param {{ between_object_variance: object, shuffle_same_answers: object }} inputs - part-5-inputs-rows.json.
 * @returns {string} the SVG.
 */
export function rowsAgreeFigure({ between_object_variance: variance, shuffle_same_answers: shuffle }) {
  const scaleA = linear(0, 100, LEFT_A, RIGHT_A);
  const scaleB = linear(0, 100, LEFT_B, RIGHT_B);
  const rows = placeRows(TOP, ROW);
  const bottom = TOP + rows.length * ROW;
  const body = [
    ...RUN_WORDS.flatMap((name, run) => [
      marker(run, 22 + run * 104, 20),
      text(36 + run * 104, 24.5, name, { "font-size": 13 }),
    ]),
    text(LEFT_A, 54, "Rows alike:", { "font-size": 13, "font-weight": 700 }),
    text(LEFT_A, 71, "% of variance", { "font-size": 13, fill: colours.muted }),
    text(LEFT_A, 87, "between objects", { "font-size": 13, fill: colours.muted }),
    text(LEFT_B, 54, "Answer kept", { "font-size": 13, "font-weight": 700 }),
    text(LEFT_B, 71, "after shuffle,", { "font-size": 13, fill: colours.muted }),
    text(LEFT_B, 87, "% of objects", { "font-size": 13, fill: colours.muted }),
    ...grid(scaleA, [0, 50, 100], TOP, bottom, String),
    ...grid(scaleB, [0, 50, 100], TOP, bottom, String),
    ...rowLabels(rows, ROW),
  ];
  for (const row of rows.filter((item) => item.site)) {
    body.push(...runMarkers(scaleA, row.y, variance[row.site].values));
    if (shuffle[row.site]) body.push(...runMarkers(scaleB, row.y, shuffle[row.site].values));
  }
  const said = (site) => variance[site].texts.join(", ");
  return svgDocument(
    {
      width: 380,
      height: bottom + 30,
      title:
        "Rows of one object grow alike only in stage 4, and the arrangement stops mattering inside stage 3",
      description: `Left, the share of the rows' variance that lies between objects, in the first, second and third training run: ${said("b6")} after block 6 of stage 3, ${said("s4b1")} after block 1 of stage 4 and ${said("s4")} at the output of stage 4. Right, the share of answers unchanged when an object's rows are shuffled among its own cells: ${shuffle.in.texts.join(", ")} at the entrance of stage 3 and ${shuffle.b6.texts.join(", ")} after block 6.`,
    },
    body,
  );
}
