/**
 * The third figure of part 6: the share of real test chairs that become tables when the table-minus-chair
 * direction is added to every row at the end of stage 2, 3 or 4, at three doses, against a random
 * direction of the same length. Drawn from part-6-inputs-push.json.
 */
import { countPanelsFigure } from "./count-panels.mjs";

/**
 * @param {object} inputs - the whole part-6-inputs-push.json.
 * @returns {string} the SVG.
 */
export function pushFigure(inputs) {
  return countPanelsFigure(inputs.panels, {
    title: "One direction added at the end of stage 3 turns chairs into tables; a random direction does not",
    description:
      "Share of the real test chairs that a training run names table after one direction is added to every row, in three training runs. At the end of stage 2 none become tables at any dose. At the end of stage 3 about 10 to 17 per cent do at dose 1 and about 95 to 100 per cent at dose 2. At the end of stage 4 all do from dose 1. A random direction of the same length, drawn as a hollow marker, changes almost none.",
    axis: "% of the chairs named table",
  });
}
