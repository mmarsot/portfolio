/**
 * The packed-array reader of part 2's figures: the published map bundle stores each array packed,
 * as the viewer reads it, and the opening figure reads it the same way.
 */

/**
 * Real values of one packed bundle array, read little-endian as the viewer does.
 * @param {{ dtype: string, data: string, scale?: number }} entry - a bundle array.
 * @returns {number[]} the values.
 */
export function decodeArray(entry) {
  const bytes = Buffer.from(entry.data, "base64");
  const read = { i2: (at) => bytes.readInt16LE(at * 2), u1: (at) => bytes[at] }[entry.dtype];
  const size = entry.dtype === "i2" ? 2 : 1;
  return Array.from({ length: bytes.length / size }, (_, at) => read(at) * (entry.scale ?? 1));
}
