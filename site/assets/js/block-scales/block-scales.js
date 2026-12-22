/**
 * The block-scales explorer of the "Compressing GLiNER" post: twelve made-up numbers rounded with
 * one scale for all of them and with one scale per block of four, while the reader makes one of
 * them large. The markup holds the controls and an empty drawing; without a script it stays hidden
 * and the text around it says the same thing.
 */

/** The made-up numbers; the null is the one the slider sets. */
const NUMBERS = [-0.8, 0.5, 0.3, -0.6, null, 0.7, -0.4, 0.6, 0.9, -0.5, 0.2, -0.7];
const BLOCK = 4;
const WIDTH = 380;
/** Bars are cut at this value, so the large number does not flatten the drawing itself. */
const TALLEST = 1.35;
const round = (value) => Number(value.toFixed(1));

/** Rounds a group of numbers to the whole multiples of one scale, set by its largest number. */
export function roundGroup(values, bits) {
  const most = 2 ** (bits - 1) - 1;
  const scale = Math.max(...values.map(Math.abs)) / most;
  return { scale, values: values.map((value) => Math.round(value / scale) * scale) };
}

/** The numbers after rounding with one scale per `size` of them, and the scales used. */
export function roundInBlocks(values, bits, size) {
  const groups = [];
  for (let start = 0; start < values.length; start += size) {
    groups.push(roundGroup(values.slice(start, start + size), bits));
  }
  return { scales: groups.map((group) => group.scale), values: groups.flatMap((group) => group.values) };
}

/** One row of bars: the original numbers as outlines, the rounded ones filled. */
function row(title, original, rounded, size, middle) {
  const slot = (WIDTH - 16) / original.length;
  const height = (value) => Math.min(Math.abs(value), TALLEST) * 40;
  const bar = (value, index, name) => {
    const tall = height(value);
    const x = 8 + index * slot + 4;
    return `<rect x="${round(x)}" y="${round(value < 0 ? middle : middle - tall)}" width="${round(slot - 8)}" height="${round(tall)}" class="${name}"/>`;
  };
  const breaks = [];
  for (let index = size; index < original.length; index += size) {
    const x = round(8 + index * slot);
    breaks.push(`<line x1="${x}" x2="${x}" y1="${middle - 58}" y2="${middle + 42}" class="block-edge"/>`);
  }
  return [
    `<text x="8" y="${middle - 68}" class="strong">${title}</text>`,
    ...breaks,
    ...rounded.map((value, index) => bar(value, index, "rounded")),
    ...original.map((value, index) => bar(value, index, "original")),
    `<line x1="8" x2="${WIDTH - 8}" y1="${middle}" y2="${middle}" class="axis"/>`,
  ].join("");
}

const short = (value) => (value < 0.1 ? value.toFixed(3) : value.toFixed(2));

/** Draws both rows and says how far apart the allowed values are. */
function redraw(root) {
  const large = Number(root.querySelector("input[type='range']").value);
  const bits = Number(root.querySelector("input[type='radio']:checked").value);
  const original = NUMBERS.map((value) => value ?? large);
  const whole = roundInBlocks(original, bits, original.length);
  const blocks = roundInBlocks(original, bits, BLOCK);
  root.querySelector("svg").innerHTML =
    row("One scale for all", original, whole.values, original.length, 88) +
    row("One scale per block of 4", original, blocks.values, BLOCK, 232);
  root.querySelector(".block-scales-value").textContent = String(large);
  root.querySelector(".block-scales-readout").textContent =
    `Gap between two allowed values: ${short(whole.scales[0])} everywhere with one scale; ` +
    `${blocks.scales.map(short).join(", ")} with blocks.`;
}

if (typeof document !== "undefined") {
  for (const root of document.querySelectorAll(".block-scales")) {
    root.addEventListener("input", () => redraw(root));
    root.hidden = false;
    redraw(root);
  }
}
