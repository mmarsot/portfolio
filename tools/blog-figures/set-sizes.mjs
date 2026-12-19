/**
 * The prediction-set figure of part 2: how many test objects get a 95 % answer set of 1, 2, 3 or
 * 4 and more classes, each bar split by whether the set holds the true class. Drawn from
 * part-2-checks.json.
 */
import { colours, count, element, svgDocument, text } from "./svg.mjs";

const WIDTH = 580;
const LABEL = 96;
const BAR_MAX = 220;
const ROW = 58;
const TOP = 56;
const BAR_HEIGHT = 30;

/** A hatched coral fill, so "does not contain the true class" differs by pattern, not only by colour. */
const HATCH = `<defs><pattern id="miss-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">${element("rect", { width: 6, height: 6, fill: colours.series[1] })}${element("line", { x1: 0, y1: 0, x2: 0, y2: 6, stroke: colours.surface, "stroke-width": 2 })}</pattern></defs>`;

/**
 * @param {{ set_sizes: object, test_objects: number }} checks - the whole part-2-checks.json.
 * @returns {string} the SVG.
 */
export function setSizesFigure({ set_sizes: sets, test_objects: total }) {
  const rows = Object.entries(sets.sizes);
  const biggest = Math.max(...rows.map(([, row]) => row.contains_true + row.misses_true));
  const scale = BAR_MAX / biggest;
  const body = [
    HATCH,
    text(
      10,
      22,
      `Size of each object's answer set, in classes (${Math.round(sets.target_coverage * 100)} % target)`,
      { "font-size": 14, fill: colours.muted },
    ),
  ];
  rows.forEach(([size, row], index) => {
    const y = TOP + index * ROW;
    const hit = row.contains_true;
    const miss = row.misses_true;
    const hitWidth = hit * scale;
    const missWidth = miss > 0 ? Math.max(miss * scale, 2) : 0;
    body.push(
      text(LABEL - 12, y + 21, size === "1" ? "1 class" : `${size} classes`, {
        "font-size": 15,
        "font-weight": 700,
        "text-anchor": "end",
      }),
      element("rect", { x: LABEL, y, width: hitWidth, height: BAR_HEIGHT, fill: colours.kept }),
    );
    if (missWidth) {
      body.push(
        element("rect", {
          x: LABEL + hitWidth,
          y,
          width: missWidth,
          height: BAR_HEIGHT,
          fill: "url(#miss-hatch)",
        }),
      );
    }
    const end = LABEL + hitWidth + missWidth + 8;
    body.push(
      text(end, y + 14, `${count(hit)} hold the true class`, { "font-size": 14 }),
      text(end, y + 31, `${count(miss)} do not`, {
        "font-size": 14,
        fill: miss ? colours.dropped : colours.muted,
        "font-weight": miss ? 700 : 400,
      }),
    );
  });
  const bottom = TOP + rows.length * ROW;
  body.push(
    element("rect", { x: LABEL, y: bottom, width: 14, height: 14, fill: colours.kept }),
    text(LABEL + 20, bottom + 12, "set holds the true class", { "font-size": 13 }),
    element("rect", { x: LABEL + 190, y: bottom, width: 14, height: 14, fill: "url(#miss-hatch)" }),
    text(LABEL + 210, bottom + 12, "set misses it", { "font-size": 13 }),
  );
  const summary = rows
    .map(([size, row]) => `${size}: ${row.contains_true} hold the true class, ${row.misses_true} do not`)
    .join("; ");
  return svgDocument(
    {
      width: WIDTH,
      height: bottom + 30,
      title: "How many classes each object's answer set holds",
      description: `Of ${count(total)} test objects, by set size (classes in the set): ${summary}.`,
    },
    body,
  );
}
