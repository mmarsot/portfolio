/**
 * Part 3's class-pair figure, the pure part: which bundle and colouring each of the six viewers
 * shows for a pair of classes, how the two choices stay different, and the legend line. Every
 * viewer reads the same line, from the average "From" object (purple) to the average "To" object
 * (orange). A bundle of class A holds one channel "to-B" per other class B, with A's average at
 * the purple end; so the "From" objects show "to-<To>" as stored, and the "To" objects show
 * "to-<From>" with the palette reversed (the same line, read from its other end).
 */

/** Rows of the figure: three objects per class. */
export const ROWS = 3;

/**
 * The bundles of each class, in their neutral order.
 * @param {{ bundles: { name: string, class: string }[] }} list - the figure's class-pairs.json.
 * @returns {Map<string, string[]>} class name to bundle names.
 */
export function bundlesByClass(list) {
  const byClass = new Map();
  for (const { name, class: className } of list.bundles) {
    byClass.set(className, [...(byClass.get(className) ?? []), name]);
  }
  for (const names of byClass.values()) names.sort();
  return byClass;
}

/**
 * The six cells for a pair, row by row: the "From" object on the left, the "To" object on the right.
 * @param {string} from - the class at the purple end.
 * @param {string} to - the class at the orange end.
 * @param {Map<string, string[]>} byClass - from bundlesByClass.
 * @param {string} folder - the bundles' folder, ending in "/".
 * @returns {{ src: string, channel: string, flip: boolean, className: string, label: string }[]}
 */
export function cellsFor(from, to, byClass, folder) {
  const cells = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (const [className, other, flip] of [
      [from, to, false],
      [to, from, true],
    ]) {
      const name = byClass.get(className)?.[row];
      if (!name) continue;
      cells.push({
        src: `${folder}${name}.pcv`,
        channel: `to-${other}`,
        flip,
        className,
        label: viewerLabel(className, row + 1, from, to),
      });
    }
  }
  return cells;
}

/**
 * The viewer's accessible name: which object, its true label and prediction, and its colours.
 * @param {string} className - the object's class (also the network's answer).
 * @param {number} rank - 1 to 3 within its class.
 * @param {string} from - the purple end.
 * @param {string} to - the orange end.
 * @returns {string}
 */
export function viewerLabel(className, rank, from, to) {
  return (
    `Real ${className} ${rank}: true label ${className}, prediction ${className}; ` +
    `points coloured from like the average ${from} to like the average ${to}`
  );
}

/**
 * Keeps the two classes different: when the visitor picks on one side the class the other side
 * holds, the other side moves on to the next class of the list.
 * @param {{ from: string, to: string }} pair - the two choices after the visitor's change.
 * @param {string} changed - the key of the side the visitor changed.
 * @param {string[]} classes - the classes in the order the menus list them.
 * @returns {{ from: string, to: string }}
 */
export function settlePair(pair, changed, classes) {
  if (pair.from !== pair.to) return { ...pair };
  const other = Object.keys(pair).find((side) => side !== changed);
  const next = classes[(classes.indexOf(pair[changed]) + 1) % classes.length];
  return { ...pair, [other]: next };
}

/**
 * The one legend line under the figure.
 * @param {string} from - the purple end.
 * @param {string} to - the orange end.
 * @returns {string}
 */
export function legendText(from, to) {
  return (
    `Each point is coloured by where its row sits between the average ${from} (purple) ` +
    `and the average ${to} (orange), at the end of stage 3.`
  );
}
