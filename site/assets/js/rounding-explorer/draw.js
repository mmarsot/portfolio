/**
 * The rounding explorer's two drawings, as SVG text: the weights of one output with the values
 * rounding leaves, and the network's accuracy when every weight is stored in that many bits. Pure
 * functions; colours come from the classes in quantization.css.
 */

const WIDTH = 380;
const HEIGHT = 262;
const FLOOR = 206;
const number = (value) => Number(value.toFixed(1));
const label = (x, y, words, name = "") =>
  `<text x="${number(x)}" y="${number(y)}" class="${name}">${words}</text>`;

/** The size both drawings are made for. */
export const viewBox = `0 0 ${WIDTH} ${HEIGHT}`;

/**
 * The weights of one output: the original ones as a shape and, once rounded, one bar per value
 * left, as tall as the share of the weights it holds.
 */
export function weightsDrawing(rounding, index) {
  const left = 16;
  const right = WIDTH - 16;
  const x = (value) => left + ((value + rounding.limit) / (2 * rounding.limit)) * (right - left);
  const step = (right - left) / rounding.counts.length;
  const tallest = Math.max(...rounding.counts);
  const outline = rounding.counts
    .map((count, bin) => {
      const y = number(FLOOR - (count / tallest) * 150);
      return `L${number(left + bin * step)} ${y}H${number(left + (bin + 1) * step)}`;
    })
    .join("");
  const { bits, values, counts } = rounding.widths[index];
  const most = values ? Math.max(...counts) : 1;
  const thickness = bits > 5 ? 1.5 : bits > 3 ? 3 : 6;
  const bars = (values ?? [])
    .map((value, bar) => {
      const height = Math.max((counts[bar] / most) * 165, 1);
      return `<rect x="${number(x(value) - thickness / 2)}" y="${number(FLOOR - height)}" width="${thickness}" height="${number(height)}" class="value-left"/>`;
    })
    .join("");
  return [
    label(left, 20, values ? "One output's weights, once rounded" : "One output's weights", "muted"),
    `<path d="M${left} ${FLOOR}${outline}V${FLOOR}Z" class="${values ? "weights-behind" : "value-left"}"/>`,
    bars,
    `<line x1="${left}" x2="${right}" y1="${FLOOR}" y2="${FLOOR}" class="axis"/>`,
    label(x(0), FLOOR + 21, "0", "muted middle"),
    label(left, FLOOR + 21, "negative", "muted"),
    label(right, FLOOR + 21, "positive", "muted end"),
  ].join("");
}

/** Accuracy against bits for the whole network, plain rounding and GPTQ, the chosen width marked. */
export function accuracyDrawing(rounding, index) {
  const left = 40;
  const right = WIDTH - 18;
  const { widths } = rounding;
  const x = (place) => left + 16 + (place / (widths.length - 1)) * (right - left - 32);
  const y = (value) => FLOOR - (value / 100) * 165;
  const curve = (key) =>
    widths
      .map((width, place) => [place, width[key]])
      .filter(([, value]) => value !== undefined)
      .map(([place, value], order) => `${order ? "L" : "M"}${number(x(place))} ${number(y(value))}`)
      .join("");
  const grid = [0, 50, 100]
    .map(
      (value) =>
        `<line x1="${left}" x2="${right}" y1="${number(y(value))}" y2="${number(y(value))}" class="grid"/>${label(left - 7, y(value) + 4.5, value, "muted end")}`,
    )
    .join("");
  const ticks = widths
    .map((width, place) =>
      label(x(place), FLOOR + 21, width.bits, `middle ${place === index ? "strong" : "muted"}`),
    )
    .join("");
  const mark = (value, name) =>
    value === undefined
      ? ""
      : `<circle cx="${number(x(index))}" cy="${number(y(value))}" r="6" class="mark ${name}"/>`;
  return [
    label(8, 20, "Test objects named right, %", "muted"),
    grid,
    ticks,
    label((left + right) / 2, FLOOR + 42, "bits per weight, everywhere", "muted middle"),
    `<path d="${curve("plain")}" class="line line-plain"/>`,
    `<path d="${curve("gptq")}" class="line line-gptq"/>`,
    label(x(6) + 14, y(83.1) - 16, "GPTQ", "strong halo end"),
    label(x(5) + 4, y(45), "plain", "muted strong halo end"),
    mark(widths[index].plain, "mark-plain"),
    mark(widths[index].gptq, "mark-gptq"),
  ].join("");
}

/** The sentence under the drawings: the values left, the file and what the network still gets right. */
export function readout(rounding, index) {
  const { bits, size, plain, gptq } = rounding.widths[index];
  const file = `${size < 10 ? size.toFixed(2) : size.toFixed(1)} MB`;
  if (bits === 32) return `Nothing rounded: ${file}, ${plain.toFixed(1)} % right.`;
  // Below 4 bits every code is used; from 4 bits up the values sit evenly around zero, one code unused.
  const allowed = bits < 4 ? 2 ** bits : 2 ** bits - 1;
  const right =
    gptq === undefined
      ? `${plain.toFixed(1)} % right`
      : `${plain.toFixed(1)} % right with plain rounding, ${gptq.toFixed(1)} % with GPTQ`;
  return `${bits} bits: ${allowed} values per output, ${file}, ${right}.`;
}
