/**
 * The first figure of part 5: how often a single row names its object's class when a plain
 * read-out is fitted at each of 13 places in the network, in three training runs, against the same
 * read-out fitted on shuffled labels. Drawn from part-5-inputs.json.
 */
import { grid, marker, RUN_WORDS } from "./dot-plot.mjs";
import { linear, placeRows, rowLabels, runMarkers } from "./layer-rows.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const LEFT = 116;
const RIGHT = 362;
const ROW = 22;
const TOP = 84;
const GREY = "#9aa5a3";

/**
 * @param {{ readout: { accuracy: object, control: object } }} inputs - the whole part-5-inputs.json.
 * @returns {string} the SVG.
 */
export function readoutAlongDepthFigure({ readout }) {
  const scale = linear(0, 100, LEFT, RIGHT);
  const named = (where, site) => `${where} ${readout.accuracy[site].texts.join(", ")}`;
  const controls = Object.values(readout.control).flatMap((site) => site.values);
  const rows = placeRows(TOP, ROW);
  const bottom = TOP + rows.length * ROW;
  const body = [
    text(16, 22, "A single row names its object's class", { "font-size": 14, fill: colours.muted }),
    ...RUN_WORDS.flatMap((name, run) => [
      marker(run, 22 + run * 104, 42),
      text(36 + run * 104, 46.5, name, { "font-size": 13 }),
    ]),
    element("line", {
      x1: 16,
      y1: 62,
      x2: 32,
      y2: 62,
      stroke: GREY,
      "stroke-width": 6,
      "stroke-linecap": "round",
    }),
    text(40, 66.5, "same read-out, labels shuffled (control)", { "font-size": 13 }),
    ...grid(scale, [0, 25, 50, 75, 100], TOP, bottom, String),
    ...rowLabels(rows, ROW),
    text(RIGHT, bottom + 38, "% of an object's rows named right", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "end",
    }),
  ];
  for (const row of rows.filter((item) => item.site)) {
    const { values } = readout.accuracy[row.site];
    const control = readout.control[row.site].values;
    body.push(
      element("line", {
        x1: scale(Math.min(...control) - 0.5),
        y1: row.y,
        x2: scale(Math.max(...control) + 0.5),
        y2: row.y,
        stroke: GREY,
        "stroke-width": 6,
        "stroke-linecap": "round",
      }),
      ...runMarkers(scale, row.y, values),
    );
  }
  return svgDocument(
    {
      width: 380,
      height: bottom + 48,
      title: "The class can be read from a single row, more and more clearly with depth",
      description: `Share of an object's rows that a plain read-out names right, in the first, second and third training run: ${named("at the output of stage 0", "s0")}; ${named("at the entrance of stage 3", "in")}; ${named("after block 6 of stage 3", "b6")}; ${named("at the output of stage 4", "s4")}. The same read-out fitted on shuffled labels stays between ${Math.min(...controls)} and ${Math.max(...controls)} per cent.`,
    },
    body,
  );
}
