/**
 * The surroundings figure of part 3: accuracy on untouched scans, with the surroundings removed,
 * and with them swapped for another object's (the same class, then another class, joined by the
 * gap between the two), then with the surroundings alone on a scale of its own. One marker per
 * training run. Drawn from part-3-inputs-scenes.json.
 */
import { grid, marker, PLOT_RIGHT, runLabel, scaleX, WIDTH } from "./dot-plot.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const TOP = 64;
const HEADER = 26;
const LINE = 21;
const SWAP_LINE = 60;
const percentOf = (entry) => entry.text.replace(" %", "");
const gapOf = (entry) => entry.text.split(" points")[0];

/** One plain group: three single markers, each with its accuracy beside it. */
function singleGroup(label, entries, scale, top, side) {
  const body = [text(16, top + 14, label, { "font-size": 14, "font-weight": 700 })];
  entries.forEach((entry, run) => {
    const y = top + HEADER + run * LINE + 6;
    const x = scale(entry.value);
    const outward = side === "left" ? { x: x - 11, anchor: "end" } : { x: x + 11, anchor: "start" };
    body.push(
      ...runLabel(run, y),
      marker(run, x, y),
      text(outward.x, y + 4.5, percentOf(entry), {
        "font-size": 13,
        "font-weight": 700,
        "text-anchor": outward.anchor,
      }),
    );
  });
  return body;
}

/**
 * @param {{ surroundings: object }} inputs - the whole part-3-inputs-scenes.json.
 * @returns {string} the SVG.
 */
export function surroundingsFigure({ surroundings: data }) {
  const scale = scaleX(70, 94);
  const smallScale = scaleX(0, 100);
  const plainHeight = HEADER + 3 * LINE + 10;
  const swapTop = TOP + 2 * plainHeight;
  const swapHeight = HEADER + 20 + 3 * SWAP_LINE;
  const onlyTop = swapTop + swapHeight + 62;
  const aloneBottom = onlyTop + plainHeight - 8;
  const upperBottom = swapTop + swapHeight - 8;
  const untouched = data.untouched[0].value;
  const body = [
    text(16, 22, "Accuracy on the 581 test objects", { "font-size": 14, fill: colours.muted }),
    ...grid(scale, [70, 75, 80, 85, 90], TOP - 8, upperBottom, (value) => `${value} %`),
    element("line", {
      x1: scale(untouched),
      y1: TOP - 14,
      x2: scale(untouched),
      y2: upperBottom,
      stroke: colours.muted,
      "stroke-dasharray": "4 3",
    }),
    text(scale(untouched) - 6, TOP - 20, "untouched", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "end",
    }),
    ...singleGroup("Untouched scans", data.untouched, scale, TOP, "left"),
    ...singleGroup("Surroundings removed", data.removed, scale, TOP + plainHeight, "left"),
    text(16, swapTop + 14, "Surroundings swapped for another object's", {
      "font-size": 14,
      "font-weight": 700,
    }),
    marker(0, 22, swapTop + 34, { hollow: true, ink: colours.text }),
    text(34, swapTop + 38, "same class", { "font-size": 13 }),
    marker(0, 130, swapTop + 34, { ink: colours.text }),
    text(142, swapTop + 38, "other class", { "font-size": 13 }),
  ];
  for (let run = 0; run < 3; run += 1) {
    const y = swapTop + HEADER + 20 + run * SWAP_LINE + 26;
    const same = scale(data.swap_same[run].value);
    const other = scale(data.swap_other[run].value);
    body.push(
      ...runLabel(run, y),
      element("line", { x1: other, y1: y, x2: same, y2: y, stroke: colours.series[run], "stroke-width": 3 }),
      marker(run, same, y, { hollow: true }),
      marker(run, other, y),
      text(same, y - 11, percentOf(data.swap_same[run]), {
        "font-size": 13,
        "font-weight": 700,
        "text-anchor": "middle",
      }),
      text(other, y - 11, percentOf(data.swap_other[run]), {
        "font-size": 13,
        "font-weight": 700,
        "text-anchor": "middle",
      }),
      text((same + other) / 2, y + 22, `gap ${gapOf(data.gap[run])} points`, {
        "font-size": 13,
        "font-weight": 700,
        "text-anchor": "middle",
      }),
    );
  }
  body.push(
    text(16, onlyTop - 12, "Another scale: the surroundings alone", { "font-size": 14, fill: colours.muted }),
    ...grid(smallScale, [0, 25, 50, 75, 100], onlyTop - 4, aloneBottom, (value) => `${value} %`),
    element("line", {
      x1: smallScale(data.chance_uniform.value),
      y1: onlyTop - 4,
      x2: smallScale(data.chance_uniform.value),
      y2: aloneBottom,
      stroke: colours.muted,
      "stroke-dasharray": "4 3",
    }),
    ...singleGroup("Surroundings only", data.only, smallScale, onlyTop, "right"),
    text(PLOT_RIGHT, aloneBottom + 38, `dashed line: a guess, ${data.chance_uniform.text}`, {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "end",
    }),
  );
  const gaps = data.gap.map(gapOf).join(", ");
  return svgDocument(
    {
      width: WIDTH,
      height: aloneBottom + 48,
      title: "Swapping in another class's surroundings costs about 5 points more than the same class's",
      description: `Accuracy of the first, second and third training run. Untouched ${data.untouched.map((e) => e.text).join(", ")}; surroundings removed ${data.removed.map((e) => e.text).join(", ")}; swapped for the same class ${data.swap_same.map((e) => e.text).join(", ")}; swapped for another class ${data.swap_other.map((e) => e.text).join(", ")}; the gap between the two swaps is ${gaps} points. The surroundings alone give ${data.only.map((e) => e.text).join(", ")}, against ${data.chance_uniform.text} for a uniform guess.`,
    },
    body,
  );
}
