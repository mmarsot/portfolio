/**
 * The edge-case figures of part 2: where a few misclassified objects sit on
 * the map of every layer, and how the 5 nearest validation objects vote for
 * them at every layer. Both are drawn from committed inputs: the post's
 * published layer bundle and part-2-edge-cases.json, the numbers computed on
 * the study's real features.
 */
import { colours, element, svgDocument, text } from "./svg.mjs";

/** Colours shared by both figures: an edge case's true class, the class it is taken for, others. */
const TRUE_CLASS = colours.kept;
const TAKEN_FOR = colours.series[1];
const OTHER = "#d6cfc3";
const PANEL = 100;
const GAP = 8;
const LEFT = 170;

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

/** Short layer names for the column heads, as the viewer numbers them. */
const short = (key) =>
  ({ hidden_1: "head 1", hidden_2: "head 2", logits: "scores" })[key] ?? key.replace("stage_", "stage ");

/**
 * Each edge case on every layer's map after fine-tuning, one row per case: its true class in
 * teal, the class the network takes it for in coral, every other object grey, the case ringed.
 * One path per colour keeps the file small.
 * @param {object} bundle - the published layer bundle (JSON).
 * @param {object} input - part-2-edge-cases.json.
 * @returns {string} the SVG.
 */
export function edgeMapsFigure(bundle, input) {
  const labels = decodeArray(bundle.arrays[bundle.labels]).map((label) => bundle.classes[label].name);
  const maps = bundle.layers.map((layer) => decodeArray(bundle.arrays[layer.after.positions]));
  const reach =
    1.05 *
    Math.max(
      ...bundle.states.flatMap((state) =>
        bundle.layers.flatMap((layer) => decodeArray(bundle.arrays[layer[state].positions]).map(Math.abs)),
      ),
    );
  const width = LEFT + bundle.layers.length * (PANEL + GAP);
  const height = 30 + input.cases.length * (PANEL + GAP) + 26;
  const body = bundle.layers.map((layer, column) =>
    text(LEFT + column * (PANEL + GAP) + PANEL / 2, 20, short(layer.key), {
      "text-anchor": "middle",
      "font-size": 12,
    }),
  );
  input.cases.forEach((edge, row) => {
    const top = 30 + row * (PANEL + GAP);
    body.push(
      text(0, top + PANEL / 2 - 2, `${row + 1} · ${edge.true},`, { "font-size": 13, "font-weight": 700 }),
    );
    body.push(text(0, top + PANEL / 2 + 14, `taken for ${edge.predicted.after}`, { "font-size": 13 }));
    maps.forEach((positions, column) => {
      const left = LEFT + column * (PANEL + GAP);
      const place = (x, y) => [
        left + PANEL / 2 + (x / reach) * (PANEL / 2),
        top + PANEL / 2 - (y / reach) * (PANEL / 2),
      ];
      body.push(
        element("rect", { x: left, y: top, width: PANEL, height: PANEL, fill: colours.faint, rx: 4 }),
      );
      const strokes = { [OTHER]: "", [TAKEN_FOR]: "", [TRUE_CLASS]: "" };
      labels.forEach((name, object) => {
        const stroke = name === edge.true ? TRUE_CLASS : name === edge.predicted.after ? TAKEN_FOR : OTHER;
        const [x, y] = place(positions[2 * object], positions[2 * object + 1]);
        strokes[stroke] += `M${x.toFixed(0)} ${y.toFixed(0)}h0`;
      });
      for (const [stroke, d] of Object.entries(strokes)) {
        body.push(
          element("path", { d, stroke, "stroke-width": 2.4, "stroke-linecap": "round", fill: "none" }),
        );
      }
      const [x, y] = place(...edge.map.after[column]);
      body.push(
        element("circle", { cx: x, cy: y, r: 5, fill: "none", stroke: colours.text, "stroke-width": 1.6 }),
      );
    });
  });
  const keyTop = height - 8;
  [
    [TRUE_CLASS, "its true class"],
    [TAKEN_FOR, "the class it is taken for"],
    [OTHER, "other classes"],
  ].forEach(([fill, words], index) => {
    const x = LEFT + [0, 130, 320][index];
    body.push(element("circle", { cx: x + 4, cy: keyTop - 4, r: 4, fill }));
    body.push(text(x + 12, keyTop, words, { "font-size": 12 }));
  });
  body.push(
    element("circle", {
      cx: LEFT + 450,
      cy: keyTop - 4,
      r: 5,
      fill: "none",
      stroke: colours.text,
      "stroke-width": 1.6,
    }),
  );
  body.push(text(LEFT + 460, keyTop, "the edge case", { "font-size": 12 }));
  return svgDocument(
    {
      width,
      height,
      title: "Where each edge case sits on every layer's map, after fine-tuning",
      description: `The ${bundle.objects} OBJ_BG test objects on the map of each of the ${bundle.layers.length} layers after fine-tuning, one row per edge case, with its true class and the class it is taken for coloured and the case ringed.`,
    },
    body,
  );
}

/**
 * The classes of each edge case's 5 nearest validation objects at every layer, before and after
 * fine-tuning: one square per neighbour, teal for its true class, coral for the class the
 * fine-tuned network predicts, grey for any other.
 * @param {object} input - part-2-edge-cases.json.
 * @returns {string} the SVG.
 */
export function edgeVotesFigure(input) {
  const cell = PANEL + GAP;
  const left = LEFT;
  const rowHeight = 18;
  const caseHeight = 2 * rowHeight + 16;
  const width = left + input.layers.length * cell;
  const height = 30 + input.cases.length * caseHeight + 30;
  const body = input.layers.map((key, column) =>
    text(left + column * cell + PANEL / 2, 20, short(key), { "text-anchor": "middle", "font-size": 12 }),
  );
  input.cases.forEach((edge, index) => {
    const top = 30 + index * caseHeight;
    body.push(
      text(0, top + 12, `${index + 1} · ${edge.true}, taken for ${edge.predicted.after}`, {
        "font-size": 13,
        "font-weight": 700,
      }),
    );
    // One path per colour per case keeps the file short.
    const squares = { [TRUE_CLASS]: "", [TAKEN_FOR]: "", [OTHER]: "" };
    ["before", "after"].forEach((state, row) => {
      const y = top + 18 + row * rowHeight;
      body.push(
        text(left - 8, y + 10, state, { "text-anchor": "end", "font-size": 12, fill: colours.muted }),
      );
      edge.votes[state].forEach((votes, column) => {
        votes.forEach((name, slot) => {
          const fill = name === edge.true ? TRUE_CLASS : name === edge.predicted.after ? TAKEN_FOR : OTHER;
          squares[fill] += `M${left + column * cell + 20 + slot * 13} ${y}h11v13h-11z`;
        });
      });
    });
    for (const [fill, d] of Object.entries(squares)) {
      if (d) body.push(element("path", { d, fill }));
    }
  });
  const keyTop = height - 10;
  [
    [TRUE_CLASS, "its true class"],
    [TAKEN_FOR, "the class the fine-tuned network takes it for"],
    [OTHER, "another class"],
  ].forEach(([fill, words], index) => {
    const x = [0, 130, 470][index];
    body.push(element("rect", { x, y: keyTop - 10, width: 9, height: 12, rx: 1.5, fill }));
    body.push(text(x + 14, keyTop, words, { "font-size": 12 }));
  });
  return svgDocument(
    {
      width,
      height,
      title: "How each edge case's nearest validation objects vote, layer by layer",
      description: input.cases
        .map(
          (edge, index) =>
            `Case ${index + 1}, a ${edge.true} taken for a ${edge.predicted.after}: votes for ${edge.true} after fine-tuning, layer by layer, ${edge.votes.after.map((votes) => votes.filter((name) => name === edge.true).length).join(", ")} of 5.`,
        )
        .join(" "),
    },
    body,
  );
}
