/**
 * The second figure of part 7: for each training change, the measure it aimed at, in the baseline and with
 * the change, one marker per training run, and the mark written beforehand as a dashed line.
 * Drawn from part-7-inputs-marks.json.
 */
import { valuePanelsFigure } from "./value-panels.mjs";

/**
 * @param {object} inputs - the whole part-7-inputs-marks.json.
 * @returns {string} the SVG.
 */
export function marksFigure(inputs) {
  return valuePanelsFigure(inputs.panels, {
    title: "Each change's target measure against the mark written before the runs",
    description:
      "Three panels, one per training change, each with the measure the change aimed at, for the baseline (hollow markers) and the change, in three training runs, and the mark as a dashed line. Grid jitter was to make erasing stage 0 cost at least 5 points; it cost 0.2, 2.6 and 1.5, against 0.3, 1.9 and 2.1 for the baseline. Mixing was to bring the desk and table errors down to 6 or fewer; they were 10, 8 and 9 against 8, 8 and 8. Sampling was to raise the accuracy in the 50 to 65 per cent surroundings band by 3 points over the baseline; it reached 82.9 to 86.8 per cent. No change reached its line.",
    axis: "values of each panel's own axis",
    row: 28,
  });
}
