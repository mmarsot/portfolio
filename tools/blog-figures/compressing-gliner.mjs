/**
 * The figures of the "Compressing GLiNER" post, drawn from compressing-gliner-inputs.json: a
 * worked rounding example with made-up numbers, the names found by each way of storing and
 * multiplying the layers, and where each version unpacks its layers. The layers keep one colour.
 */
import { colours, element, svgDocument, text } from "./svg.mjs";

const WIDTH = 380;
const LAYERS = colours.series[1];
const bold = { "font-weight": 700 };
const quiet = { "font-size": 13, fill: colours.muted };
const middle = { "text-anchor": "middle" };

/** Four made-up numbers. */
const EXAMPLE = [0.62, -0.31, 0.05, -0.9];

/** The worked example: one scale for four numbers, the whole numbers stored and what they give back. */
export function roundingExample(bits) {
  const most = 2 ** (bits - 1) - 1;
  const scale = Math.max(...EXAMPLE.map(Math.abs)) / most;
  const stored = EXAMPLE.map((value) => Math.round(value / scale));
  return { scale, stored, back: stored.map((whole) => whole * scale) };
}

/** A number with a real minus sign and no negative zero. */
const print = (value, digits) => {
  const shown = Math.abs(value).toFixed(digits);
  return (value < 0 && Number(shown) !== 0 ? "−" : "") + shown;
};

/** Four made-up numbers stored in 8 and in 4 bits, then read back. */
export function roundingFigure() {
  const column = (index) => 158 + index * 62;
  const body = [];
  const words = [];
  const row = (y, label, values, boxed) => {
    body.push(text(8, y, label, boxed ? bold : { "font-size": 13 }));
    values.forEach((value, index) => {
      if (boxed) {
        body.push(
          element("rect", { x: column(index) - 26, y: y - 19, width: 52, height: 28, rx: 6, fill: LAYERS }),
        );
      }
      const style = boxed ? { fill: colours.surface, ...bold } : {};
      body.push(text(column(index), y, value, { ...middle, ...style }));
    });
  };
  const original = EXAMPLE.map((value) => print(value, 2));
  row(24, "Original", original, false);
  words.push(`Original: ${original.join(", ")}`);
  [8, 4].forEach((bits, index) => {
    const top = 46 + index * 96;
    const { scale, stored, back } = roundingExample(bits);
    const whole = stored.map((value) => print(value, 0));
    const read = back.map((value) => print(value, 2));
    body.push(element("line", { x1: 8, y1: top, x2: WIDTH - 8, y2: top, stroke: colours.grid }));
    row(top + 32, `In ${bits} bits`, whole, true);
    row(top + 66, `× ${scale.toFixed(4)}`, read, false);
    words.push(`In ${bits} bits: ${whole.join(", ")}; times ${scale.toFixed(4)}: ${read.join(", ")}`);
  });
  return svgDocument(
    {
      width: WIDTH,
      height: 228,
      title: "Four numbers stored in 8 and in 4 bits",
      description: `${words.join(". ")}.`,
    },
    body,
  );
}

/** Names found, one bar per way of storing and multiplying the layers. */
export function namesFigure(versions) {
  const left = 8;
  const scale = (value) => (value / 100) * 300;
  const body = versions.flatMap(({ name, note, found }, index) => {
    const top = 20 + index * 66;
    return [
      text(left, top, name, bold),
      text(WIDTH - 8, top, note, { ...quiet, "text-anchor": "end" }),
      element("rect", { x: left, y: top + 10, width: scale(100), height: 24, fill: colours.faint }),
      element("rect", { x: left, y: top + 10, width: scale(found), height: 24, fill: colours.muted }),
      text(WIDTH - 8, top + 28, `${found.toFixed(1)} %`, { ...bold, "text-anchor": "end" }),
    ];
  });
  return svgDocument(
    {
      width: WIDTH,
      height: 2 + versions.length * 66,
      title: "Names found, by how the layers are stored and multiplied",
      description: `${versions.map((a) => `${a.name} (${a.note}): ${a.found} %`).join("; ")}.`,
    },
    body,
  );
}

/** Where each version turns its layers back into 32 bits, and the memory measured for each. */
export function memoryFigure({ memory }) {
  const stages = ["On disk", "In memory", "Multiplied"];
  const x = (index) => 8 + index * 126;
  const versions = [
    { name: "First version", bits: [16, 32, 32], total: memory.first },
    { name: "New version", bits: [8, 8, 8], total: memory.new },
  ];
  const body = stages.map((stage, index) => text(x(index) + 56, 18, stage, { ...quiet, ...middle }));
  versions.forEach(({ name, bits, total }, index) => {
    const top = 50 + index * 112;
    body.push(
      text(8, top, name, bold),
      text(WIDTH - 8, top, `${total} GB in use`, { ...bold, "text-anchor": "end" }),
    );
    bits.forEach((width, stage) => {
      const height = width * 1.6;
      const base = top + 66;
      body.push(
        element("rect", { x: x(stage), y: base - height, width: 112, height, fill: LAYERS }),
        text(x(stage) + 56, base + 17, `${width} bits`, { ...middle, "font-size": 13 }),
      );
    });
  });
  return svgDocument(
    {
      width: WIDTH,
      height: 254,
      title: "How wide the layers' numbers are on disk, in memory and when multiplied",
      description: versions
        .map(
          (v) =>
            `${v.name}: ${stages.map((s, i) => `${s.toLowerCase()} ${v.bits[i]} bits`).join(", ")}; ${v.total} GB in use.`,
        )
        .join(" "),
    },
    body,
  );
}
