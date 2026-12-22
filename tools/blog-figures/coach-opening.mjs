/**
 * The opening picture of the Insusty Privacy Coach project page: a made-up prompt, and what the
 * chatbot gets instead. The placeholders are the ones the extension writes. Green marks what the
 * rules find, orange what the private AI model finds.
 */
import { colours, element, svgDocument, text } from "./svg.mjs";

const WIDTH = 380;
const RULES = colours.series[0];
const MODEL = colours.series[1];
const VALUES = 122;

/** Each line of the prompt: its plain words, the value to hide, its placeholder and who finds it. */
const LINES = [
  ["Please refund", "Camille Martin", "[NAME]", MODEL],
  ["on account", "FR76 3000 6000 0112 3456 7890 189", "[FINANCIAL]", RULES],
  ["and write to", "camille.martin@example.com", "[EMAIL]", RULES],
];

/** One card: its title, then the prompt's lines with either the values or their placeholders. */
function card(top, title, hidden) {
  return [
    text(8, top, title, { "font-weight": 700 }),
    element("rect", {
      x: 8,
      y: top + 10,
      width: WIDTH - 16,
      height: 112,
      rx: 10,
      fill: colours.surface,
      stroke: colours.grid,
    }),
    ...LINES.flatMap(([words, value, placeholder, colour], index) => {
      const y = top + 38 + index * 34;
      const shown = hidden ? placeholder : value;
      const width = hidden ? shown.length * 8.5 + 14 : shown.length * (shown.includes("@") ? 7.2 : 6.6) + 14;
      return [
        text(20, y, words, { "font-size": 14 }),
        element("rect", {
          x: VALUES,
          y: y - 17,
          width,
          height: 24,
          rx: 5,
          fill: hidden ? colour : colours.surface,
          stroke: colour,
          "stroke-width": 1.5,
        }),
        text(VALUES + width / 2, y, shown, {
          "font-size": 13,
          "text-anchor": "middle",
          ...(hidden ? { fill: colours.surface, "font-weight": 700 } : {}),
        }),
      ];
    }),
  ];
}

/** @returns {string} the SVG. */
export function coachOpeningFigure() {
  return svgDocument(
    {
      width: WIDTH,
      height: 324,
      title: "What you type, and what the chatbot gets",
      description: `You type: ${LINES.map(([words, value]) => `${words} ${value}`).join(" ")}. The chatbot gets: ${LINES.map(([words, , placeholder]) => `${words} ${placeholder}`).join(" ")}.`,
    },
    [
      ...card(20, "What you type", false),
      element("path", {
        d: "M30 156 v22 m-5 -6 l5 6 l5 -6",
        fill: "none",
        stroke: colours.muted,
        "stroke-width": 1.5,
      }),
      text(46, 172, "checked on your own computer", { "font-size": 13, fill: colours.muted }),
      ...card(200, "What the chatbot gets", true),
    ],
  );
}
