/**
 * The swap player's pure part: for a selected region (named by the step at which the first order
 * switches it), which bundle and frame each of the four viewers shows, and the lines of text.
 * Bundle swap-<a|b>-<k> holds the scene after k switches of the first (a) or second (b) order; its
 * "switch" channel marks one region in a fourth colour: frame 0 the region switched next, frame 1
 * the one switched last. So the region of step k is "before" in bundle k - 1, frame 0, and "after"
 * in bundle k, frame 1.
 */

export const ORDERS = [
  { key: "first", bundle: "a", name: "First order" },
  { key: "second", bundle: "b", name: "Second order" },
];
export const CHANNEL = "switch";
const MINUS = "\u2212";

/**
 * A number as the page writes it: a true minus sign, and no "minus zero".
 * @param {number} value
 * @param {boolean} [signed] - also write "+" before a positive value.
 * @param {number} [digits] - decimals: two for a jump or a credit, one for a score.
 * @returns {string}
 */
export function formatNumber(value, signed = false, digits = 2) {
  const text = Math.abs(value).toFixed(digits);
  if (Number(text) === 0) return text;
  if (value < 0) return `${MINUS}${text}`;
  return signed ? `+${text}` : text;
}

/** 1st, 2nd, 3rd, 4th, ..., 11th, 12th, 13th, ..., 21st, 22nd. */
export function ordinal(number) {
  const tens = number % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[number % 10] ?? "th");
  return `${number}${suffix}`;
}

/**
 * Where the region of a first-order step sits in both orders.
 * @param {{ steps: { first: number[], second: number[] } }} data - swap-player.json.
 * @param {number} step - 1 to 32, the first order's step.
 * @returns {{ region: number, first: number, second: number }} the region and its step in each order.
 */
export function placeOf(data, step) {
  const region = data.steps.first[step - 1];
  return { region, first: step, second: data.steps.second.indexOf(region) + 1 };
}

/**
 * The first-order step of the region that an order switches at a given step.
 * @param {{ steps: { first: number[], second: number[] } }} data
 * @param {"first" | "second"} order
 * @param {number} step
 * @returns {number}
 */
export function firstStepOf(data, order, step) {
  return data.steps.first.indexOf(data.steps[order][step - 1]) + 1;
}

/**
 * The four viewers, row by row: first order before and after the switch, then the second order.
 * @param {object} data - swap-player.json.
 * @param {number} step - the first order's step of the selected region.
 * @param {string} folder - the bundles' folder, ending in "/".
 * @returns {{ src: string, channel: string, frame: number, label: string }[]}
 */
export function viewersFor(data, step, folder) {
  const place = placeOf(data, step);
  return ORDERS.flatMap(({ key, bundle, name }) => {
    const at = place[key];
    return [
      {
        src: `${folder}swap-${bundle}-${at - 1}.pcv`,
        channel: CHANNEL,
        frame: 0,
        label: `${name}, before this region's switch: ${at - 1} of 32 regions switched`,
      },
      {
        src: `${folder}swap-${bundle}-${at}.pcv`,
        channel: CHANNEL,
        frame: 1,
        label: `${name}, after this region's switch: ${at} of 32 regions switched`,
      },
    ];
  });
}

/**
 * The title above a row of viewers, in two parts: the order's name, drawn bold, and the rest.
 * @param {object} data - swap-player.json.
 * @param {number} step - the first order's step of the selected region.
 * @param {"first" | "second"} order
 * @returns {{ name: string, rest: string }} e.g. "First order" and ", switched 9th: score −1.8 →
 *   −1.6"; the jump is in its box.
 */
export function rowTitle(data, step, order) {
  const at = placeOf(data, step)[order];
  const scores = data.tracks[order];
  // Scores to one decimal and the jump (in its box) to two: each is its own value rounded, and a
  // reader does not expect numbers of different precision to add up to the last digit.
  return {
    name: ORDERS.find((entry) => entry.key === order).name,
    rest:
      `, switched ${ordinal(at)}: score ${formatNumber(scores[at - 1], false, 1)} \u2192 ` +
      `${formatNumber(scores[at], false, 1)}`,
  };
}

/**
 * The row's title as one line of text.
 * @param {object} data - swap-player.json.
 * @param {number} step - the first order's step of the selected region.
 * @param {"first" | "second"} order
 * @returns {string} e.g. "First order, switched 9th: score −1.8 → −1.6".
 */
export function rowLine(data, step, order) {
  const { name, rest } = rowTitle(data, step, order);
  return name + rest;
}

/**
 * The line beside the credit's box: what the credit is (its value is in the box).
 * @param {{ orders: number }} data - swap-player.json.
 * @returns {string}
 */
export function creditLine(data) {
  return `This region's credit is its mean jump over the ${data.orders} orders.`;
}

/** The spoken value of both axes' sliders: the picked region's place in each order. */
export function stepText(data, step) {
  const place = placeOf(data, step);
  return `region switched ${ordinal(place.first)} in the first order, ${ordinal(place.second)} in the second`;
}
