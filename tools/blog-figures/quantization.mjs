/**
 * The figures of the "Model quantization" post: the classifier's file before and after drawn to
 * scale, the per-layer study as a grid, and the steps to the final model. Drawn from
 * quantization-inputs.json. A kind of layer keeps one colour in every figure and in the rounding
 * explorer.
 */
import { colours, element, svgDocument, text } from "./svg.mjs";

const WIDTH = 380;
/** The kinds of layer in drawing order, with the post's name and colour for each. */
const KINDS = [
  { key: "conv", name: "position convolutions", fill: colours.series[0] },
  { key: "mlp", name: "dense layers", fill: colours.series[1] },
  { key: "attn", name: "attention", fill: colours.series[2] },
  { key: "rest", name: "the rest", fill: colours.floor },
];
const small = { "font-size": 13 };
const quiet = { "font-size": 13, fill: colours.muted };
const bold = { "font-weight": 700 };
const megabytes = (size) => `${size < 10 ? size.toFixed(2) : size.toFixed(1)} MB`;
const share = (value) => `${value.toFixed(1)} %`;

/**
 * One file as a square whose area is its size: the position convolutions on the left, the other
 * kinds stacked on the right, each part's area its own megabytes.
 */
function fileSquare(step, left, bottom, pixelsPerMegabyte) {
  const side = Math.sqrt(step.size * pixelsPerMegabyte);
  const top = bottom - side;
  const split = (step.parts.conv / step.size) * side;
  const others = step.size - step.parts.conv;
  let y = top;
  const boxes = [{ kind: KINDS[0], x: left, y: top, width: split, height: side }];
  for (const kind of KINDS.slice(1)) {
    const height = (step.parts[kind.key] / others) * side;
    boxes.push({ kind, x: left + split, y, width: side - split, height });
    y += height;
  }
  const drawn = boxes.map(({ kind, x, y: boxTop, width, height }) =>
    element("rect", {
      x,
      y: boxTop,
      width,
      height,
      fill: kind.fill,
      stroke: colours.surface,
      "stroke-width": 1,
    }),
  );
  return { side, top, boxes, drawn };
}

/** The opening figure: the file before and after, at one scale. */
export function fileToScaleFigure({ steps }) {
  const before = steps[0];
  const after = steps.at(-1);
  const bottom = 292;
  const pixelsPerMegabyte = 240 ** 2 / before.size;
  const large = fileSquare(before, 8, bottom, pixelsPerMegabyte);
  const little = fileSquare(after, 288, bottom, pixelsPerMegabyte);
  const [conv, dense, attention] = large.boxes;
  const inside = (box, line, words) =>
    text(box.x + 7, box.y + 21 + line * 17, words, { ...small, fill: colours.surface, ...bold });
  const drawing = svgDocument(
    {
      width: WIDTH,
      height: 326,
      title: "The classifier's file before and after, drawn to scale",
      description: `Two squares whose areas are file sizes. Before: ${megabytes(before.size)}, more than two thirds of it position convolutions, then dense layers and attention. After: ${megabytes(after.size)}, about a fifteenth of the area. Test objects named right: ${share(before.right)} before, ${share(after.right)} after.`,
    },
    [
      text(8, 20, "Before", quiet),
      text(8, 40, megabytes(before.size), { "font-size": 17, ...bold }),
      ...large.drawn,
      inside(conv, 0, "Position"),
      inside(conv, 1, "convolutions"),
      inside(dense, 0, "Dense"),
      inside(dense, 1, "layers"),
      inside(attention, 0, "Attention"),
      text(288, little.top - 32, "After", quiet),
      text(288, little.top - 12, megabytes(after.size), { "font-size": 17, ...bold }),
      ...little.drawn,
      text(8, bottom + 22, `${share(before.right)} right`),
      text(288, bottom + 22, `${share(after.right)} right`),
    ],
  );
  // It sits on the page itself, so it drops the background the framed figures have.
  return drawing.replace(/<rect width="\d+" height="\d+" fill="#ffffff"\/>\n/, "");
}

/** The five stages' columns of the layer grid. */
const STAGES = [0, 1, 2, 3, 4];
/** The grid's rows, in the order the text names them. */
const GRID_KINDS = [KINDS[0], KINDS[2], KINDS[1]];
/** A change with its sign, "0.0" when it rounds to nothing. */
const signed = (value) => {
  const shown = Math.abs(value).toFixed(1);
  if (shown === "0.0") return shown;
  return (value < 0 ? "−" : "+") + shown;
};

/**
 * The per-layer study: for each kind of layer and stage, its size in the 4-bit file, then the
 * change in accuracy when it is removed and when it is put at 2 bits. A cell the final model
 * takes is framed.
 */
export function layerGridFigure({ layers }) {
  const left = 116;
  const cell = { width: 50, height: 32 };
  const tables = [
    ["Size in the 4-bit file, MB", ({ size }) => [size.toFixed(2), Math.min(size / 8, 1) * 0.3, false]],
    ["Removed: change in points", ({ removed, kept }) => [signed(removed), loss(removed), kept === 0]],
    ["At 2 bits: change in points", ({ twoBits, kept }) => [signed(twoBits), loss(twoBits), kept === 2]],
  ];
  /** How dark a loss is drawn: nothing under a point, then darker up to 20 points. */
  function loss(change) {
    return change > -1 ? 0 : 0.12 + Math.min(-change / 20, 1) * 0.4;
  }
  const body = [];
  const words = [];
  let y = 18;
  for (const [title, read] of tables) {
    body.push(text(8, y, title, bold));
    y += 22;
    for (const stage of STAGES) {
      body.push(
        text(left + (stage + 0.5) * cell.width, y, `${stage === 0 ? "stage " : ""}${stage}`, {
          ...quiet,
          "text-anchor": "middle",
        }),
      );
    }
    y += 8;
    const frames = [];
    for (const { key, name } of GRID_KINDS) {
      const lines = name === "position convolutions" ? ["position conv."] : [name];
      body.push(text(8, y + 21, lines[0], small));
      layers[key].forEach((entry, stage) => {
        const [shown, dark, taken] = read(entry);
        const box = {
          x: left + stage * cell.width + 1,
          y: y + 1,
          width: cell.width - 2,
          height: cell.height - 2,
        };
        body.push(element("rect", { ...box, rx: 4, fill: colours.faint }));
        if (dark > 0) {
          body.push(
            element("rect", { ...box, rx: 4, fill: colours.muted, "fill-opacity": Number(dark.toFixed(2)) }),
          );
        }
        if (taken) {
          frames.push(
            element("rect", { ...box, rx: 4, fill: "none", stroke: colours.text, "stroke-width": 2.5 }),
          );
        }
        body.push(
          text(box.x + box.width / 2, y + 21, shown, {
            ...small,
            ...(taken ? bold : {}),
            "text-anchor": "middle",
          }),
        );
      });
      words.push(
        `${title}, ${name}, stages 0 to 4: ${layers[key].map((entry) => read(entry)[0]).join(", ")}`,
      );
      y += cell.height;
    }
    body.push(...frames);
    y += 30;
  }
  return svgDocument(
    {
      width: WIDTH,
      height: y - 20,
      title: "What each layer weighs, and what the 4-bit network loses without it or with it at 2 bits",
      description: `${words.join(". ")}.`,
    },
    body,
  );
}

/** The steps to the final model: each bar is the file, split by kind of layer. */
export function recipeStepsFigure({ steps }) {
  const left = 8;
  const right = 246;
  const scale = (size) => (size / steps[0].size) * (right - left);
  const body = [];
  let key = left;
  for (const { name, fill } of KINDS.slice(0, 3)) {
    body.push(
      element("rect", { x: key, y: 10, width: 11, height: 11, fill }),
      text(key + 16, 20, name, small),
    );
    key += 32 + name.length * 6.4;
  }
  body.push(text(372, 44, "right", { ...quiet, "text-anchor": "end" }));
  steps.forEach((step, index) => {
    const top = 56 + index * 50;
    let x = left;
    body.push(text(left, top, step.name));
    for (const { key: kind, fill } of KINDS) {
      const width = scale(step.parts[kind]);
      body.push(element("rect", { x, y: top + 7, width, height: 20, fill }));
      x += width;
    }
    body.push(
      text(x + 8, top + 22, megabytes(step.size), bold),
      text(372, top + 22, share(step.right), { "text-anchor": "end" }),
    );
  });
  return svgDocument(
    {
      width: WIDTH,
      height: 56 + steps.length * 50 - 14,
      title: "The file step by step",
      description: `File size and share of the test objects named right after each step. ${steps.map((step, index) => `${step.name}: ${megabytes(step.size)}, ${share(step.right)}`).join("; ")}.`,
    },
    body,
  );
}
