/**
 * Data side of part 2's object map: reads the page's own layer bundle (the same file the layer
 * viewer reads) and answers the questions the map asks: where each object sits on a layer, or
 * between two layers as the viewer slides, which objects a lens covers, and what that group
 * holds. No drawing here, so tests can call it directly.
 */

/** The layers in network order, worded as the post words them. */
export const LAYER_NAMES = {
  stage_0: "Encoder stage 0",
  stage_1: "Encoder stage 1",
  stage_2: "Encoder stage 2",
  stage_3: "Encoder stage 3",
  stage_4: "Encoder stage 4",
  hidden_1: "Head, hidden layer 1",
  hidden_2: "Head, hidden layer 2",
  logits: "Class scores",
};

/**
 * Real values of one packed bundle array, as the layer viewer decodes them.
 * @param {{ dtype: string, data: string, scale?: number }} entry - a bundle array.
 * @returns {number[]} the values.
 */
export function decodeEntry(entry) {
  const type = { i2: Int16Array, u1: Uint8Array }[entry.dtype];
  if (!type) throw new Error(`unknown array type ${entry.dtype}`);
  const bytes = Uint8Array.from(atob(entry.data), (letter) => letter.charCodeAt(0));
  return Array.from(new type(bytes.buffer), (value) => value * (entry.scale ?? 1));
}

/**
 * Everything the map draws from one bundle: per object its class and the fine-tuned network's
 * answer; per layer every object's place before and after fine-tuning (`positions` is after);
 * and the reach the layer viewer frames every map with, so both draw a dot at the same spot.
 * @param {object} bundle - the published layer bundle (JSON).
 * @returns {{ classes: object[], labels: number[], predicted: number[] | null, reach: number, layers: { key: string, name: string, positions: number[], before: number[] }[] }} the map data.
 */
export function readBundle(bundle) {
  const layers = bundle.layers.map((layer) => ({
    key: layer.key,
    name: LAYER_NAMES[layer.key] ?? layer.key,
    positions: decodeEntry(bundle.arrays[layer.after.positions]),
    before: decodeEntry(bundle.arrays[layer.before.positions]),
  }));
  let reach = 0;
  for (const { positions, before } of layers) {
    for (const value of [...positions, ...before]) reach = Math.max(reach, Math.abs(value));
  }
  return {
    classes: bundle.classes,
    labels: decodeEntry(bundle.arrays[bundle.labels]),
    predicted: bundle.predicted ? decodeEntry(bundle.arrays[bundle.predicted]) : null,
    reach: 1.05 * reach,
    layers,
  };
}

/**
 * Every object's place at a point of the layer viewer's slider: on a layer, or part of the way
 * between two, as the viewer itself draws it.
 * @param {object} data - from readBundle.
 * @param {"before" | "after"} state - the network before or after fine-tuning.
 * @param {number} place - 0 for the first layer, up to the last; fractions lie between layers.
 * @returns {number[]} x and y per object.
 */
export function positionsAt(data, state, place) {
  const last = data.layers.length - 1;
  const at = Math.min(last, Math.max(0, place));
  const low = Math.floor(at);
  const high = Math.min(last, low + 1);
  const side = (index) => (state === "before" ? data.layers[index].before : data.layers[index].positions);
  if (at === low || low === high) return side(low);
  return blend(side(low), side(high), at - low);
}

/** Places part of the way from one map to another. */
export const blend = (from, to, share) => from.map((value, at) => value + (to[at] - value) * share);

/** Where the viewer writes each class's name: the median place of its objects. */
export function classMedians(positions, labels, classCount) {
  const median = (values) => {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = sorted.length >> 1;
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  };
  return Array.from({ length: classCount }, (_, label) => {
    const members = labels.flatMap((value, object) => (value === label ? [object] : []));
    if (!members.length) return null;
    const xs = members.map((object) => positions[2 * object]);
    const ys = members.map((object) => positions[2 * object + 1]);
    return { label, x: median(xs), y: median(ys) };
  }).filter(Boolean);
}

/**
 * The object nearest each recorded place on one layer's map: how the post's four odd objects are
 * found again in a bundle whose rows carry no id.
 * @param {number[]} positions - one layer's places, x and y per object.
 * @param {[number, number][]} places - where the cases were recorded on that layer.
 * @returns {number[]} one object index per place.
 */
export function nearestObjects(positions, places) {
  const count = positions.length / 2;
  return places.map(([x, y]) => {
    let best = 0;
    let bestDistance = Infinity;
    for (let object = 0; object < count; object += 1) {
      const distance = (positions[2 * object] - x) ** 2 + (positions[2 * object + 1] - y) ** 2;
      if (distance < bestDistance) [best, bestDistance] = [object, distance];
    }
    return best;
  });
}

/**
 * The objects a round lens covers on one layer's map.
 * @param {number[]} positions - one layer's places, x and y per object.
 * @param {[number, number]} centre - the lens centre, in map units.
 * @param {number} radius - the lens radius, in map units.
 * @returns {number[]} the covered objects, nearest the centre first.
 */
export function objectsInLens(positions, [x, y], radius) {
  const found = [];
  for (let object = 0; object < positions.length / 2; object += 1) {
    const distance = Math.hypot(positions[2 * object] - x, positions[2 * object + 1] - y);
    if (distance <= radius) found.push([distance, object]);
  }
  return found.sort((a, b) => a[0] - b[0]).map(([, object]) => object);
}

/**
 * What a group of objects holds: how many of each class, largest first, and which are mistakes.
 * @param {number[]} objects - the group.
 * @param {{ classes: object[], labels: number[], predicted: number[] | null }} data - from readBundle.
 * @returns {{ count: number, classes: { name: string, colour: string, count: number }[], mistakes: { object: number, truth: string, answer: string }[] }} the summary.
 */
export function summarise(objects, { classes, labels, predicted }) {
  const counts = new Map();
  for (const object of objects) counts.set(labels[object], (counts.get(labels[object]) ?? 0) + 1);
  const mistakes = predicted
    ? objects
        .filter((object) => predicted[object] !== labels[object])
        .map((object) => ({
          object,
          truth: classes[labels[object]].name,
          answer: classes[predicted[object]].name,
        }))
    : [];
  return {
    count: objects.length,
    classes: [...counts]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .map(([label, count]) => ({ name: classes[label].name, colour: classes[label].colour, count })),
    mistakes,
  };
}

const MISTAKES_LISTED = 5;

/** "a bag" or "an ottoman", for the panel's sentences. */
export const withArticle = (name) => `${/^[aeiou]/.test(name) ? "an" : "a"} ${name}`;

/** One sentence about a group: its size, its classes and its mistakes. */
export function describeGroup(summary, opening) {
  if (!summary.count) return `${opening}: no object.`;
  const classes = summary.classes.map(({ name, count }) => `${name} ${count}`).join(" · ");
  const words = [`${opening}: ${summary.count} ${summary.count === 1 ? "object" : "objects"} (${classes}).`];
  const { mistakes } = summary;
  if (mistakes.length) {
    const listed = mistakes
      .slice(0, MISTAKES_LISTED)
      .map(({ truth, answer }) => `${withArticle(truth)} taken for ${withArticle(answer)}`);
    if (mistakes.length > MISTAKES_LISTED) listed.push(`${mistakes.length - MISTAKES_LISTED} more`);
    words.push(`${mistakes.length} ${mistakes.length === 1 ? "mistake" : "mistakes"}: ${listed.join(", ")}.`);
  } else {
    words.push("The network names every one right.");
  }
  return words.join(" ");
}
