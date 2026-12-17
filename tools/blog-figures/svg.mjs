/**
 * Small helpers shared by the blog figure generators: an SVG element writer,
 * the figure palette and a seeded random generator, so every figure is plain
 * text that the same inputs always rebuild byte for byte.
 */

/**
 * Figure colours. The figures are static images on a white card, so they use
 * one light palette: the three series hues pass the dataviz skill's palette
 * validator on white (lightness band, chroma, colour-blind separation).
 */
export const colours = {
  surface: "#ffffff",
  text: "#1f2a2a",
  muted: "#566262",
  grid: "#e2d9ca",
  faint: "#f3eee5",
  series: ["#00897b", "#d9622b", "#6a4ce2"],
  kept: "#00897b",
  dropped: "#c0392b",
};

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
