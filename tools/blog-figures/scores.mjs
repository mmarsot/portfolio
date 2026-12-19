/**
 * The first figure of part 7: the test accuracy of each training run for the baseline recipe and for each
 * of the three training changes. Drawn from part-7-inputs-scores.json.
 */
import { valuePanelsFigure } from "./value-panels.mjs";

/**
 * @param {object} inputs - the whole part-7-inputs-scores.json.
 * @returns {string} the SVG.
 */
export function scoresFigure(inputs) {
  return valuePanelsFigure(inputs.panels, {
    title: "No training change moves the test accuracy clearly away from the baseline",
    description:
      "Test accuracy of each of three training runs, for the baseline recipe and for three training changes. All three baselines score 90.9 per cent. Grid jitter scores 87.4, 91.2 and 90.5, mixing 90.2, 88.6 and 90.0, and sampling 92.3, 89.0 and 92.3. The dashed line is the baseline's 90.9.",
    axis: "% of the 581 test objects right",
  });
}
