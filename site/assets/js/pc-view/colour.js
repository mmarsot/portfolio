/**
 * Channel values to colours. The colours themselves live in pc-view.css as
 * custom properties (light and dark); this file only maps values onto them,
 * so it stays pure and testable.
 */

/** Steps of a sampled ramp: finer than the eye separates on a 3 px dot. */
export const RAMP_STEPS = 32;

/**
 * Parses a CSS colour as written in pc-view.css: #rgb, #rrggbb or rgb(r g b) / rgb(r, g, b).
 * @param {string} text - the colour.
 * @returns {number[]} [r, g, b] in 0..255; mid grey when the text is not understood.
 */
export function parseColour(text) {
  const value = text.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((digit) => digit + digit).join("") : hex;
    return [0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16));
  }
  const numbers = /^rgba?\(([^)]*)\)$/i
    .exec(value)?.[1]
    .split(/[\s,/]+/)
    .filter(Boolean)
    .map(Number);
  return numbers?.length >= 3 ? numbers.slice(0, 3) : [128, 128, 128];
}

/**
 * A colour along a ramp of evenly spaced stops.
 * @param {number[][]} stops - two or more [r, g, b] colours, low to high.
 * @param {number} t - position in [0, 1]; values outside are clamped.
 * @returns {number[]} [r, g, b], rounded.
 */
export function rampColour(stops, t) {
  const at = Math.max(0, Math.min(1, t)) * (stops.length - 1);
  const low = Math.min(Math.floor(at), stops.length - 2);
  const mix = at - low;
  return stops[low].map((channel, index) => Math.round(channel + (stops[low + 1][index] - channel) * mix));
}

/**
 * The palette a channel draws with, and each point's entry in it.
 * @param {{ kind: string, labels?: string[], muted?: number[] }} channel - a decoded channel.
 * @param {Uint8Array | Int8Array} values - one frame of the channel.
 * @param {{ category: number[][], muted: number[], scalar: number[][], diverging: number[][] }} colours - from CSS.
 * @returns {{ palette: number[][], index: Uint8Array, muted: Uint8Array }} palette colours,
 *   per-point palette index, and per-point 1 where the point is drawn smaller and fainter.
 */
export function colourPoints(channel, values, colours) {
  const count = values.length;
  const index = new Uint8Array(count);
  const muted = new Uint8Array(count);
  if (channel.kind === "category") {
    const slots = categorySlots(channel, colours);
    const palette = [...colours.category, colours.muted];
    for (let point = 0; point < count; point++) {
      index[point] = slots[values[point]] ?? 0;
      muted[point] = index[point] === colours.category.length ? 1 : 0;
    }
    return { palette, index, muted };
  }
  const stops = channel.kind === "diverging" ? colours.diverging : colours.scalar;
  const palette = Array.from({ length: RAMP_STEPS }, (_, step) => rampColour(stops, step / (RAMP_STEPS - 1)));
  for (let point = 0; point < count; point++) index[point] = rampStep(channel.kind, values[point]);
  return { palette, index, muted };
}

/**
 * Which ramp step a value falls on.
 * @param {string} kind - "scalar" (0..255) or "diverging" (-127..127, 0 at the centre).
 * @param {number} value - the stored value.
 * @returns {number} step in 0..RAMP_STEPS-1; a diverging 0 sits on the neutral middle.
 */
export function rampStep(kind, value) {
  const t = kind === "diverging" ? (Math.max(-127, Math.min(127, value)) + 127) / 254 : value / 255;
  return Math.min(RAMP_STEPS - 1, Math.round(t * (RAMP_STEPS - 1)));
}

/**
 * Palette slot of each category value: muted values share the muted grey, the
 * others take the colour-blind-safe colours in order, so "object" is always the first one.
 * @param {{ labels?: string[], muted?: number[] }} channel - a category channel.
 * @param {{ category: number[][] }} colours - from CSS.
 * @returns {number[]} slot per value; colours.category.length means muted.
 */
export function categorySlots(channel, colours) {
  const muted = new Set(mutedCategories(channel));
  let next = 0;
  return Array.from({ length: 256 }, (_, value) =>
    muted.has(value) ? colours.category.length : next++ % colours.category.length,
  );
}

/** Category values drawn muted: the channel's own list, else any label called "background". */
function mutedCategories(channel) {
  if (Array.isArray(channel.muted)) return channel.muted;
  return (channel.labels ?? []).flatMap((label, value) => (/^background$/i.test(label) ? [value] : []));
}

/**
 * What the HTML legend shows for a channel.
 * @param {{ kind: string, labels?: string[], low?: string, high?: string }} channel - a decoded channel.
 * @param {{ category: number[][], muted: number[], scalar: number[][], diverging: number[][] }} colours - from CSS.
 * @returns {{ swatches?: { label: string, colour: string, muted: boolean }[], gradient?: string,
 *   low?: string, mid?: string, high?: string }} swatches for a category, else a ramp.
 */
export function legendFor(channel, colours) {
  const css = ([red, green, blue]) => `rgb(${red} ${green} ${blue})`;
  if (channel.kind === "category") {
    const slots = categorySlots(channel, colours);
    const palette = [...colours.category, colours.muted];
    const swatches = (channel.labels ?? []).map((label, value) => ({
      label,
      colour: css(palette[slots[value]]),
      muted: slots[value] === colours.category.length,
    }));
    return { swatches };
  }
  const stops = channel.kind === "diverging" ? colours.diverging : colours.scalar;
  return {
    gradient: `linear-gradient(to right, ${stops.map(css).join(", ")})`,
    low: channel.low ?? (channel.kind === "diverging" ? "against" : "low"),
    mid: channel.kind === "diverging" ? (channel.mid ?? "0") : undefined,
    high: channel.high ?? (channel.kind === "diverging" ? "for" : "high"),
  };
}

/**
 * The theme's point colours, read from pc-view.css's custom properties.
 * @param {{ getPropertyValue: (name: string) => string }} style - the element's computed style.
 * @returns {{ category: number[][], muted: number[], scalar: number[][], diverging: number[][],
 *   fade: number[], ring: string }} colours as [r, g, b]; ring is a CSS colour for the canvas.
 */
export function themeColours(style) {
  const read = (name, count) =>
    Array.from({ length: count }, (_, index) => style.getPropertyValue(`--pcv-${name}-${index + 1}`))
      .filter((value) => value.trim())
      .map(parseColour);
  return {
    category: read("category", 7),
    muted: parseColour(style.getPropertyValue("--pcv-muted")),
    scalar: read("scalar", 5),
    diverging: read("diverging", 5),
    fade: parseColour(style.getPropertyValue("--pcv-fade")),
    ring: style.getPropertyValue("--pcv-ring").trim() || "rgb(128 128 128 / 0.3)",
  };
}
