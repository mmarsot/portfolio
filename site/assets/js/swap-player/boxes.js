/**
 * The swap player's boxes, the pure part: the region's jump in each order and its credit, each
 * shown as a number on a background of the page's diverging credit ramp. The scale is fixed for
 * the pair (symmetric about zero, up to the largest jump any region makes in any order), so a
 * colour means the same amount in every row and for every region. swap-player-boxes.css holds one
 * colour per level; the module and the static markup only set the level.
 */
import { ORDERS, formatNumber, placeOf, rowLine } from "./selection.js";

/** Levels on each side of zero: -LEVELS (most negative) to +LEVELS. */
export const LEVELS = 8;

/**
 * The scale's limit: the largest absolute jump or credit in the data, rounded up to a whole number.
 * @param {{ jumps: number[][], credit: number[] }} data - swap-player.json.
 * @returns {number}
 */
export function jumpLimit(data) {
  return Math.ceil(Math.max(...data.jumps.flat().map(Math.abs), ...data.credit.map(Math.abs)));
}

/**
 * A value's colour level. The square root spreads the many small jumps over the pale levels
 * instead of leaving them all at the neutral middle, while a few large ones reach the ends.
 * @param {number} value - a jump or a credit.
 * @param {number} limit - the scale's limit (jumpLimit).
 * @returns {number} an integer from -LEVELS to LEVELS; 0 for zero.
 */
export function levelOf(value, limit) {
  const share = Math.min(Math.abs(value) / limit, 1);
  const level = Math.round(LEVELS * Math.sqrt(share));
  return value < 0 && level > 0 ? -level : level;
}

/**
 * The three boxes for a region: its jump in the first order, in the second, and its credit.
 * @param {object} data - swap-player.json.
 * @param {number} step - the first order's step of the selected region.
 * @returns {{ key: string, label: string, text: string, level: number }[]}
 */
export function boxesFor(data, step) {
  const { region } = placeOf(data, step);
  const limit = jumpLimit(data);
  const jumps = ORDERS.map(({ key }, index) => {
    const value = data.jumps[region][index];
    return { key, label: "jump", text: formatNumber(value, true), level: levelOf(value, limit) };
  });
  const credit = data.credit[region];
  return [
    ...jumps,
    { key: "credit", label: "credit", text: formatNumber(credit), level: levelOf(credit, limit) },
  ];
}

/**
 * What a screen reader hears once per selection: both rows' lines with their jumps, and the credit.
 * @param {object} data - swap-player.json.
 * @param {number} step - the first order's step of the selected region.
 * @returns {string}
 */
export function announcement(data, step) {
  const [first, second, credit] = boxesFor(data, step);
  return (
    `${rowLine(data, step, "first")}, jump ${first.text}. ` +
    `${rowLine(data, step, "second")}, jump ${second.text}. Credit ${credit.text}.`
  );
}
