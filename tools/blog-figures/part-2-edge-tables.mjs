/**
 * The "Table view" of part 2's two edge-case figures, built from the numbers the figures are
 * drawn from: part-2-edge-cases.json (votes, map positions) and the published layer bundle (the
 * centre of each class on every map). Run directly, it prints both tables' HTML as JSON.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { decodeArray } from "./edge-cases.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(here, "../../site");
const BUNDLE = "blog/point-cloud-classifier-part-2/bundles/layers/layers-obj_bg.json";

/** Plain layer names, as the post's neighbour-vote table writes them. */
const LAYER_NAMES = {
  stage_0: "Stage 0",
  stage_1: "Stage 1",
  stage_2: "Stage 2",
  stage_3: "Stage 3",
  stage_4: "Stage 4",
  hidden_1: "Head, hidden layer 1",
  hidden_2: "Head, hidden layer 2",
  logits: "Class scores",
};

/**
 * "4 box, 1 bag": the classes of a list of neighbours, most frequent first, ties in name order.
 * @param {string[]} classes - one class name per neighbour.
 * @returns {string} the counts in plain words.
 */
export function countWords(classes) {
  const counts = new Map();
  for (const name of classes) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([name, count]) => `${count} ${name}`)
    .join(", ");
}

const table = (caption, headers, rows) =>
  `<div class="table-scroll" data-r-skip><table class="data-table"><caption>${caption}</caption>` +
  `<thead><tr><th scope="col">Layer</th>${headers.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead>` +
  `<tbody>${rows.map(([name, cells]) => `<tr><th scope="row">${name}</th>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

/**
 * @param {object} input - part-2-edge-cases.json.
 * @returns {string} what the cases are, for both captions.
 */
const casesWords = (input) =>
  input.cases.map((edge, at) => `${at + 1} a ${edge.true} taken for a ${edge.predicted.after}`).join(", ");

/**
 * Table view of edge-votes.svg: per layer and case, the classes of its 5 nearest validation objects.
 * @param {object} input - part-2-edge-cases.json.
 * @returns {string} HTML.
 */
export function votesTable(input) {
  const headers = input.cases.map((_, at) => `Case ${at + 1}`);
  return [
    ["before", "Before fine-tuning"],
    ["after", "After fine-tuning"],
  ]
    .map(([state, title]) =>
      table(
        `${title}: the classes of each case's 5 nearest validation objects, as counts. Cases: ${casesWords(input)}.`,
        headers,
        input.layers.map((key, layer) => [
          LAYER_NAMES[key],
          input.cases.map((edge) => countWords(edge.votes[state][layer])),
        ]),
      ),
    )
    .join("\n");
}

/**
 * Table view of edge-maps.svg: per layer and case, how far its ring sits from the centre of its
 * own class and from the centre of the class it is taken for, on the map after fine-tuning.
 * @param {object} bundle - the published layer bundle.
 * @param {object} input - part-2-edge-cases.json.
 * @returns {string} HTML.
 */
export function mapsTable(bundle, input) {
  const labels = decodeArray(bundle.arrays[bundle.labels]).map((label) => bundle.classes[label].name);
  const maps = bundle.layers.map((layer) => decodeArray(bundle.arrays[layer.after.positions]));
  const centre = (positions, name) => {
    const members = labels.flatMap((label, object) => (label === name ? [object] : []));
    return [0, 1].map(
      (axis) => members.reduce((sum, object) => sum + positions[2 * object + axis], 0) / members.length,
    );
  };
  const rows = input.layers.map((key, layer) => [
    LAYER_NAMES[key],
    input.cases.map((edge) => {
      const [x, y] = edge.map.after[layer];
      const far = (name) => {
        const [cx, cy] = centre(maps[layer], name);
        return Math.hypot(x - cx, y - cy).toFixed(1);
      };
      return `${far(edge.true)} / ${far(edge.predicted.after)}`;
    }),
  ]);
  return table(
    "Map distance from each case to the centre of its own class / to the centre of the class it is taken for, on each layer's map after fine-tuning, in map units. A map is a guide, not a measurement: distances on it mean little. " +
      `Cases: ${casesWords(input)}.`,
    input.cases.map((_, at) => `Case ${at + 1}`),
    rows,
  );
}

/** @returns {{ maps: string, votes: string }} both tables' HTML. */
export function edgeTables() {
  const bundle = JSON.parse(readFileSync(path.join(siteRoot, BUNDLE), "utf8"));
  const input = JSON.parse(readFileSync(path.join(here, "part-2-edge-cases.json"), "utf8"));
  return { maps: mapsTable(bundle, input), votes: votesTable(input) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.stdout.write(JSON.stringify(edgeTables()));
}
