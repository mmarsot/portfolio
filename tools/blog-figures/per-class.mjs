/**
 * The third figure of part 7: for each class, how much the test accuracy of the baseline runs changes when
 * the surroundings are removed and when the surroundings of another class are swapped in, in points, one
 * marker per run, classes sorted by the mean loss on removal. Drawn from part-7-inputs-classes.json.
 */
import { valuePanelsFigure } from "./value-panels.mjs";

/**
 * @param {object} inputs - the whole part-7-inputs-classes.json.
 * @returns {string} the SVG.
 */
export function perClassFigure(inputs) {
  const panel = (title, measure) => ({
    title,
    min: -40,
    max: 10,
    ticks: [-40, -30, -20, -10, 0, 10],
    line: { value: 0, label: "no change" },
    rows: inputs.order.map((name) => {
      const entry = inputs.classes[name];
      return { label: `${name} · ${entry.n}`, values: entry[measure] };
    }),
  });
  return valuePanelsFigure(
    [
      panel("Surroundings removed", "removed_change"),
      panel("Surroundings of another class put in", "other_change"),
    ],
    {
      title: "Desks and sinks lose most when the surroundings go",
      description:
        "Change in test accuracy per class, in points, in three training runs of the baseline recipe, when the surroundings are removed and when the surroundings of an object of another class are put in. Classes are sorted by the mean loss on removal; the number after each name is the class's test objects. Desk (minus 21.1 points on average) and sink (minus 20.8) lose most when the surroundings go; door, bag and table gain a little. With another class's surroundings most classes lose, sink most, and desks lose less than with none (minus 8.5 points).",
      axis: "points of accuracy, against the same run as it is",
      row: 15,
      small: true,
    },
  );
}
