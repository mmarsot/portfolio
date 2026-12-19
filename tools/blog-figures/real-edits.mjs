/**
 * The second figure of part 6: what editing real test scans does, as counts of objects. Real chairs
 * without what is above or below the seat, real sofas without what is above it, and real tables with
 * a made-up back plate added, each against its control. Drawn from part-6-inputs-edits.json.
 */
import { countPanelsFigure } from "./count-panels.mjs";

/**
 * @param {object} inputs - the whole part-6-inputs-edits.json.
 * @returns {string} the SVG.
 */
export function realEditsFigure(inputs) {
  return countPanelsFigure(inputs.panels, {
    title:
      "Taking away what is above the seat turns real chairs into tables; a back plate turns real tables into chairs",
    description:
      "Share of real test objects whose answer changes after an edit, in three training runs; hollow markers are controls of the same size. Chairs without what is above the seat are named table by about 70 to 92 per cent, with the surroundings kept by about 31 to 47 per cent; the controls by almost none. Without what is below the seat almost no chair changes. Sofas without what is above the seat stay sofas in at most 1 of 38 objects with only the object, against about 88 per cent for the control. A made-up back plate on a real table makes 0 to 4 per cent of tables chairs at 0.25 of the top's short side and 73 to 77 per cent at 1.2; the four controls change almost none.",
    axis: "% of the objects that each run names right before the edit",
  });
}
