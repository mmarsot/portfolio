/**
 * The swap-test figure of part 3: for each training run, one bar of the 2,905 pairs in which an
 * object's filled cells are given another object's surface directions and detail. The bar splits
 * into answers that follow the cells' object, the other object, or neither. Drawn from
 * part-3-inputs.json.
 */
import { marker, RUN_WORDS, WIDTH } from "./dot-plot.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const LEFT = 16;
const BAR = WIDTH - 2 * LEFT;
const BAR_HEIGHT = 30;
const ROW = 92;
const TOP = 110;
const percentOf = (entry) => entry.text.replace(" %", "");

/** A grey hatch for "neither", so it differs from the other two by pattern, not only by tone. */
const HATCH = `<defs><pattern id="neither-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${element("rect", { width: 6, height: 6, fill: colours.floor })}${element("line", { x1: 0, y1: 0, x2: 0, y2: 6, stroke: colours.surface, "stroke-width": 2 })}</pattern></defs>`;

const PARTS = [
  { key: "follow_cells", fill: colours.series[0], words: "Answer follows the cells' object" },
  {
    key: "follow_other",
    fill: colours.series[1],
    words: "Answer follows the other object's directions and detail",
  },
  { key: "follow_neither", fill: "url(#neither-hatch)", words: "Neither" },
];

/**
 * @param {{ swap: object }} inputs - the whole part-3-inputs.json.
 * @returns {string} the SVG.
 */
export function swapSharesFigure({ swap }) {
  const body = [
    HATCH,
    text(LEFT, 22, `Swap test: ${swap.pairs.text} pairs per training run`, {
      "font-size": 14,
      fill: colours.muted,
    }),
  ];
  PARTS.forEach((part, index) => {
    const y = 40 + index * 22;
    body.push(
      element("rect", { x: LEFT, y: y - 11, width: 14, height: 14, fill: part.fill }),
      text(LEFT + 22, y + 1, part.words, { "font-size": 13 }),
    );
  });
  const summary = [];
  RUN_WORDS.forEach((name, run) => {
    const top = TOP + run * ROW;
    body.push(
      marker(run, LEFT + 6, top + 6),
      text(LEFT + 22, top + 11, name, { "font-size": 14, "font-weight": 700 }),
    );
    let at = LEFT;
    for (const part of PARTS) {
      const share = swap[part.key][run];
      const width = Math.max((share.value / 100) * BAR, 3);
      body.push(element("rect", { x: at, y: top + 20, width, height: BAR_HEIGHT, fill: part.fill }));
      if (part.key === "follow_cells") {
        body.push(
          text(at + 10, top + 41, `${share.text}`, {
            "font-size": 16,
            "font-weight": 700,
            fill: colours.surface,
          }),
        );
      }
      at += width;
    }
    const other = swap.follow_other[run];
    const neither = swap.follow_neither[run];
    body.push(
      text(LEFT, top + 68, `${percentOf(other)} % follow the other object, ${percentOf(neither)} % neither`, {
        "font-size": 13,
      }),
    );
    summary.push(
      `${name}: ${swap.follow_cells[run].text} follow the cells, ${other.text} the other object, ${neither.text} neither`,
    );
  });
  return svgDocument(
    {
      width: WIDTH,
      height: TOP + 3 * ROW - 8,
      title: "In the swap test the answer follows the cells",
      description: `Of ${swap.pairs.text} swapped pairs per training run, the answer follows the cells' object in about nine in ten, the other object's directions and detail in about one in a hundred, and neither in the rest. ${summary.join("; ")}.`,
    },
    body,
  );
}
