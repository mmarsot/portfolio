/**
 * Small helpers shared by the blog figure generators: an SVG element writer,
 * the figure palette and a seeded random generator, so every figure is plain
 * text that the same inputs always rebuild byte for byte.
 */

/**
 * Figure colours, as drawn in the light theme: the three series hues pass the
 * dataviz skill's palette validator on white (lightness band, chroma,
 * colour-blind separation). darkTwins below gives each its dark-theme colour.
 */
export const colours = {
  surface: "#ffffff",
  text: "#1f2a2a",
  muted: "#566262",
  grid: "#e2d9ca",
  faint: "#f3eee5",
  floor: "#b8ad9c",
  series: ["#00897b", "#d9622b", "#6a4ce2"],
  kept: "#00897b",
  dropped: "#c0392b",
};

/**
 * The dark-theme twin of every colour the figures draw with, so a figure follows the reader's
 * theme like the page around it. Dark surfaces and text are the site's dark theme colours; the
 * hues are lightened to stay readable on them.
 */
const darkTwins = {
  "#ffffff": "#152424",
  "#1f2a2a": "#eef3ef",
  "#566262": "#a9bab6",
  "#e2d9ca": "#2b4040",
  "#f3eee5": "#1c2f2f",
  "#d6cfc3": "#5f7473",
  "#b8ad9c": "#8a8174",
  "#9aa5a3": "#6f7f7c",
  "#eef7f5": "#143b37",
  "#d7efe9": "#1a4540",
  "#fbe3d6": "#3d2216",
  "#00897b": "#2bb3a3",
  "#d9622b": "#f0855a",
  "#6a4ce2": "#a594f2",
  "#c0392b": "#ef6b5e",
};

/** One style rule per colour: CSS outranks the drawing's fill and stroke attributes. */
const darkStyle = `<style>@media (prefers-color-scheme: dark) {${Object.entries(darkTwins)
  .map(([light, dark]) => `[fill="${light}"]{fill:${dark}}[stroke="${light}"]{stroke:${dark}}`)
  .join("")}}</style>`;

/** The font stack: the site's body face when the visitor has it, else the system's. */
export const font = "Atkinson Hyperlegible, system-ui, sans-serif";

/** Rounds a coordinate so the output stays short and stable. */
const round = (value) => (typeof value === "number" ? Number(value.toFixed(1)) : value);

/** Escapes text for an SVG text node or attribute. */
export const escape = (text) =>
  String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * One SVG element as a line of text.
 * @param {string} tag - element name.
 * @param {Record<string, string | number>} attributes - attribute values; numbers are rounded.
 * @param {string} [content] - inner text or markup; omitted for an empty element.
 * @returns {string} the element.
 */
export function element(tag, attributes, content) {
  const list = Object.entries(attributes)
    .map(([name, value]) => ` ${name}="${escape(round(value))}"`)
    .join("");
  return content === undefined ? `<${tag}${list}/>` : `<${tag}${list}>${content}</${tag}>`;
}

/**
 * A text element in the figure's font.
 * @param {number} x - anchor x.
 * @param {number} y - baseline y.
 * @param {string} words - the text.
 * @param {Record<string, string | number>} [style] - extra attributes (size, anchor, weight, fill).
 * @returns {string} the element.
 */
export function text(x, y, words, style = {}) {
  return element("text", { x, y, "font-size": 14, fill: colours.text, ...style }, escape(words));
}

/**
 * A whole SVG document with a title and a description for screen readers.
 * @param {{ width: number, height: number, title: string, description: string }} frame - size and labels.
 * @param {string[]} body - the elements, one per line.
 * @returns {string} the file's text, ending with a newline.
 */
export function svgDocument({ width, height, title, description }, body) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" font-family="${font}">`,
    element("title", {}, escape(title)),
    element("desc", {}, escape(description)),
    darkStyle,
    element("rect", { width, height, fill: colours.surface }),
    ...body,
    "</svg>",
    "",
  ].join("\n");
}

/**
 * A seeded random generator (mulberry32), so the synthetic sketches never change between builds.
 * @param {number} seed - any 32-bit integer.
 * @returns {() => number} a function returning numbers in [0, 1).
 */
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Formats a count with a thousands comma, as the post's text does. */
export const count = (value) => value.toLocaleString("en-US");
