/**
 * The "one region, 64 orders" figure of part 4: the 64 jumps of the chair score when one region of
 * one chair is switched from the table to the chair, once in each of 64 random orders, sorted
 * from smallest to largest, with their mean (the region's credit against this table) marked.
 * First training run only. Drawn from part-4-inputs-swap.json.
 */
import { HALO } from "./class-dots.mjs";
import { grid, minus, marker } from "./dot-plot.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const LEFT = 20;
const RIGHT = 362;
const TOP = 78;
const STEP = 5;
const AXIS_MIN = -1;
const AXIS_MAX = 11;

/**
 * @param {{ one_region: { jumps_sorted: number[], mean: number, mean_text: string, min_text: string,
 *   max_text: string, above_one: number } }} inputs - the whole part-4-inputs-swap.json.
 * @returns {string} the SVG.
 */
export function oneRegionOrdersFigure({ one_region: region }) {
  const scale = (value) => LEFT + ((value - AXIS_MIN) / (AXIS_MAX - AXIS_MIN)) * (RIGHT - LEFT);
  const jumps = region.jumps_sorted;
  const bottom = TOP + jumps.length * STEP;
  const body = [
    text(16, 22, "One region of one chair, in 64 random orders", { "font-size": 14, fill: colours.muted }),
    text(16, 40, "first training run; one dot per order", { "font-size": 13, fill: colours.muted }),
    ...grid(scale, [0, 2, 4, 6, 8, 10], TOP - 6, bottom, (value) => minus(value)),
    element("line", {
      x1: scale(0),
      y1: TOP - 6,
      x2: scale(0),
      y2: bottom,
      stroke: colours.muted,
      "stroke-width": 1.5,
    }),
    element("line", {
      x1: scale(region.mean),
      y1: TOP - 14,
      x2: scale(region.mean),
      y2: bottom,
      stroke: colours.text,
      "stroke-width": 2,
      "stroke-dasharray": "5 3",
    }),
    text(scale(region.mean) + 6, TOP - 18, `mean ${region.mean_text}: its credit`, {
      "font-size": 13,
      "font-weight": 700,
    }),
    text(RIGHT, bottom + 38, "jump of the chair score when the region is switched", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "end",
    }),
    text(RIGHT, TOP + 26, `${region.above_one} of the 64 orders`, {
      "font-size": 13,
      "font-weight": 700,
      "text-anchor": "end",
    }),
    text(RIGHT, TOP + 43, "give a jump above 1", {
      "font-size": 13,
      "font-weight": 700,
      "text-anchor": "end",
    }),
  ];
  jumps.forEach((jump, index) => {
    body.push(
      marker(0, scale(jump), TOP + index * STEP + STEP / 2, { ink: colours.series[0] }).replace(
        'r="5.5"',
        'r="2.6"',
      ),
    );
  });
  body.push(
    text(scale(jumps[0]) + 8, TOP + 5, `${region.min_text}`, { "font-size": 13, ...HALO }),
    text(scale(jumps.at(-1)) - 8, bottom - 2, region.max_text, {
      "font-size": 13,
      "text-anchor": "end",
      ...HALO,
    }),
  );
  return svgDocument(
    {
      width: 380,
      height: bottom + 48,
      title: "The same region is worth very different amounts in different orders",
      description: `The 64 jumps of the chair score when one region of one chair is switched from the table to the chair, in 64 random orders, sorted from ${region.min_text} to ${region.max_text}. The mean is ${region.mean_text}, and ${region.above_one} of the 64 jumps are above 1. First training run.`,
    },
    body,
  );
}
