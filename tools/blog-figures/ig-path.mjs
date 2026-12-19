/**
 * The method diagram of part 4: Integrated Gradients walks in small steps from the empty input to
 * the real input and adds up how the class score responds, so the credits add up to the difference
 * between the two scores. A sketch: it draws no data.
 */
import { HALO } from "./class-dots.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const LEFT = 44;
const RIGHT = 296;
const AXIS_Y = 262;
const LOW = 204;
const HIGH = 84;
const STEPS = 6;

/** Smooth rise from 0 to 1, so the curve is flat at both ends. */
const smooth = (u) => u * u * (3 - 2 * u);
const curveY = (x) => LOW + (HIGH - LOW) * smooth((x - LEFT) / (RIGHT - LEFT));

/** @returns {string} the SVG. */
export function igPathFigure() {
  const curve = Array.from({ length: 41 }, (_, i) => {
    const x = LEFT + ((RIGHT - LEFT) * i) / 40;
    return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${curveY(x).toFixed(1)}`;
  }).join(" ");
  const bracketX = 328;
  const body = [
    text(16, 22, "One method, in one picture", { "font-size": 14, fill: colours.muted }),
    text(16, 48, "class score", { "font-size": 13, fill: colours.muted }),
    element("line", {
      x1: LEFT,
      y1: LOW,
      x2: bracketX,
      y2: LOW,
      stroke: colours.muted,
      "stroke-dasharray": "3 4",
    }),
    element("line", {
      x1: RIGHT,
      y1: HIGH,
      x2: bracketX,
      y2: HIGH,
      stroke: colours.muted,
      "stroke-dasharray": "3 4",
    }),
    element("path", {
      d: `M${bracketX - 6} ${HIGH} H${bracketX} V${LOW} H${bracketX - 6}`,
      fill: "none",
      stroke: colours.kept,
      "stroke-width": 2.5,
    }),
    text(bracketX + 8, (HIGH + LOW) / 2 - 4, "score", {
      "font-size": 13,
      "font-weight": 700,
      fill: colours.kept,
    }),
    text(bracketX + 8, (HIGH + LOW) / 2 + 12, "gain", {
      "font-size": 13,
      "font-weight": 700,
      fill: colours.kept,
    }),
    element("line", {
      x1: LEFT,
      y1: AXIS_Y,
      x2: RIGHT,
      y2: AXIS_Y,
      stroke: colours.muted,
      "stroke-width": 1.5,
    }),
  ];
  for (let step = 0; step <= STEPS; step += 1) {
    const x = LEFT + ((RIGHT - LEFT) * step) / STEPS;
    body.push(
      element("line", {
        x1: x,
        y1: curveY(x),
        x2: x,
        y2: AXIS_Y,
        stroke: colours.grid,
        "stroke-dasharray": "2 3",
      }),
      element("line", {
        x1: x,
        y1: AXIS_Y - 6,
        x2: x,
        y2: AXIS_Y + 6,
        stroke: colours.muted,
        "stroke-width": 1.5,
      }),
    );
  }
  body.push(element("path", { d: curve, fill: "none", stroke: colours.text, "stroke-width": 2.5 }));
  for (let step = 0; step <= STEPS; step += 1) {
    const x = LEFT + ((RIGHT - LEFT) * step) / STEPS;
    body.push(
      element("circle", {
        cx: x,
        cy: curveY(x),
        r: 4.5,
        fill: colours.surface,
        stroke: colours.text,
        "stroke-width": 2,
      }),
    );
  }
  body.push(
    element("circle", {
      cx: LEFT,
      cy: AXIS_Y,
      r: 6.5,
      fill: colours.surface,
      stroke: colours.text,
      "stroke-width": 2.5,
    }),
    element("circle", {
      cx: RIGHT,
      cy: AXIS_Y,
      r: 6.5,
      fill: colours.text,
      stroke: colours.text,
      "stroke-width": 2.5,
    }),
    text(LEFT, AXIS_Y + 28, "empty input", { "font-size": 13, "font-weight": 700, "text-anchor": "start" }),
    text(RIGHT + 14, AXIS_Y + 28, "real input", {
      "font-size": 13,
      "font-weight": 700,
      "text-anchor": "end",
    }),
    text((LEFT + RIGHT) / 2, AXIS_Y + 48, "small steps along the path", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "middle",
    }),
    text(RIGHT + 4, LOW + 24, "the credits of all the", { "font-size": 13, "text-anchor": "end", ...HALO }),
    text(RIGHT + 4, LOW + 40, "steps add up to this gain", {
      "font-size": 13,
      "text-anchor": "end",
      ...HALO,
    }),
  );
  return svgDocument(
    {
      width: 380,
      height: AXIS_Y + 64,
      title: "Integrated Gradients walks from the empty input to the real input",
      description:
        "A path of small steps from the empty input to the real input. Along it the class score rises. At each step the method notes how the class score responds. The credits of all the steps add up to the difference between the class score of the real input and that of the empty input.",
    },
    body,
  );
}
