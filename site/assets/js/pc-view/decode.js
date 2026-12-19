/**
 * The pcv bundle format, version 1 (frozen; see README.md in this folder).
 * One small binary file per object: a 12-byte head, a JSON channel table,
 * Int16 positions in the unit sphere, then one byte per point per channel frame.
 */

const MAGIC = [0x50, 0x43, 0x56]; // "PCV"
export const VERSION = 1;
export const KINDS = ["category", "scalar", "diverging"];
const POSITION_SCALE = 32767;

/**
 * Reads a pcv bundle.
 * @param {ArrayBuffer} buffer - the whole file.
 * @returns {{ count: number, positions: Float32Array, channels: object[], meta: object }}
 *   positions are x,y,z interleaved (z up); each channel has name, kind, frames (one
 *   Uint8Array or Int8Array of `count` values per frame) and its optional labels.
 * @throws {Error} when the file is not a pcv version 1 bundle or its length is wrong.
 */
export function decode(buffer) {
  const view = new DataView(buffer);
  if (buffer.byteLength < 12 || MAGIC.some((byte, index) => view.getUint8(index) !== byte)) {
    throw new Error("not a pcv bundle");
  }
  if (view.getUint8(3) !== VERSION) throw new Error(`unsupported pcv version ${view.getUint8(3)}`);
  const count = view.getUint32(4, true);
  const headerBytes = view.getUint32(8, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 12, headerBytes)));
  let offset = align(12 + headerBytes);
  const positions = new Float32Array(count * 3);
  for (let index = 0; index < count * 3; index++, offset += 2) {
    positions[index] = view.getInt16(offset, true) / POSITION_SCALE;
  }
  const channels = header.channels.map((entry) => {
    if (!KINDS.includes(entry.kind)) throw new Error(`unknown channel kind ${entry.kind}`);
    const Type = entry.kind === "diverging" ? Int8Array : Uint8Array;
    const frames = [];
    for (let frame = 0; frame < (entry.frames ?? 1); frame++, offset += count) {
      frames.push(new Type(buffer.slice(offset, offset + count)));
    }
    return { ...entry, frames };
  });
  if (offset !== buffer.byteLength) throw new Error("pcv bundle length does not match its header");
  return { count, positions, channels, meta: header.meta ?? {} };
}

/**
 * Writes a pcv bundle; the exporter writes the same bytes from Python.
 * @param {{ positions: ArrayLike<number>, channels: object[], meta?: object }} cloud - positions
 *   inside the unit sphere (x,y,z interleaved); each channel has name, kind, frames (arrays of
 *   per-point values: 0..255, or -127..127 for diverging) and optional labels / frameLabels / low / high.
 * @returns {ArrayBuffer} the file.
 */
export function encode({ positions, channels, meta }) {
  const count = positions.length / 3;
  const table = channels.map(({ frames, ...rest }) => ({ ...rest, frames: frames.length }));
  const header = new TextEncoder().encode(
    JSON.stringify(meta ? { channels: table, meta } : { channels: table }),
  );
  const start = align(12 + header.length);
  const frameCount = channels.reduce((sum, channel) => sum + channel.frames.length, 0);
  const buffer = new ArrayBuffer(start + count * 6 + frameCount * count);
  const view = new DataView(buffer);
  MAGIC.forEach((byte, index) => view.setUint8(index, byte));
  view.setUint8(3, VERSION);
  view.setUint32(4, count, true);
  view.setUint32(8, header.length, true);
  new Uint8Array(buffer).set(header, 12);
  let offset = start;
  for (const value of positions) {
    view.setInt16(offset, Math.round(Math.max(-1, Math.min(1, value)) * POSITION_SCALE), true);
    offset += 2;
  }
  for (const channel of channels) {
    const Type = channel.kind === "diverging" ? Int8Array : Uint8Array;
    for (const frame of channel.frames) {
      new Type(buffer, offset, count).set(frame);
      offset += count;
    }
  }
  return buffer;
}

/**
 * Which frame a request shows: a step slider may send any number.
 * @param {{ frames: ArrayLike<unknown>[] }} channel - a decoded channel.
 * @param {number | string | null} requested - the frame attribute or property value.
 * @returns {number} the frame index, clamped to the channel's frames; 0 when unreadable.
 */
export function pickFrame(channel, requested) {
  const index = Number.parseInt(String(requested ?? 0), 10);
  return Math.max(0, Math.min(channel.frames.length - 1, Number.isFinite(index) ? index : 0));
}

/** Positions start on an even byte so Int16 values never straddle a misaligned read. */
function align(offset) {
  return offset + (offset % 2);
}
