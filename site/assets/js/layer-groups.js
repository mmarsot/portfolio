/**
 * Part 2's layer viewer (the built pointcloud-xai script in pointcloud-layers/layers.js) numbers
 * its layer buttons "1 stage 0" to "8 scores", a second numbering beside the stage numbers. This
 * script relabels them "stage 0" to "scores" and groups them as Encoder and Head, in the coloured
 * style of part 1's pipeline row.
 *
 * Temporary: at the next viewer rebuild these labels and groups belong in pointcloud-xai's
 * web/src/layers/controls.js; then this script and layer-groups.css go. layers.js stays untouched
 * here because it is a hash-pinned build (see pointcloud-layers/README.md).
 *
 * The viewer marks the current layer by the nav's child index, so the buttons stay its direct
 * children: only their text, classes and labels change, and the group titles sit in a row above.
 * If the buttons are not the eight this expects, the viewer is left exactly as it drew itself.
 */

/** The layers in the viewer's order, with the group each belongs to and its full name. */
export const LAYER_GROUPS = [
  ["stage 0", "encoder", "Encoder stage 0"],
  ["stage 1", "encoder", "Encoder stage 1"],
  ["stage 2", "encoder", "Encoder stage 2"],
  ["stage 3", "encoder", "Encoder stage 3"],
  ["stage 4", "encoder", "Encoder stage 4"],
  ["head 1", "head", "Head layer 1"],
  ["head 2", "head", "Head layer 2"],
  ["scores", "head", "Class scores"],
].map(([label, group, name]) => ({ label, group, name }));

/** The group titles shown above the row, each over its first button. */
export const GROUP_TITLES = { encoder: "Encoder", head: "Head" };

/**
 * The new label of each button, or null when the buttons are not the viewer's eight layers.
 * @param {string[]} texts - the buttons' text as the viewer wrote it, "1 stage 0" and so on.
 * @returns {typeof LAYER_GROUPS | null} one entry per button, in order.
 */
export function relabel(texts) {
  if (texts.length !== LAYER_GROUPS.length) return null;
  const fits = texts.every((text, at) => {
    const { label } = LAYER_GROUPS[at];
    const trimmed = text.trim();
    return trimmed === `${at + 1} ${label}` || trimmed === label;
  });
  return fits ? LAYER_GROUPS : null;
}

/** Puts each group title over the first button of its group, as the row scrolls or resizes. */
function placeTitles(nav, row) {
  for (const title of row.children) {
    const first = nav.querySelector(`button.layer-${title.dataset.group}`);
    if (!first) continue;
    const left = first.getBoundingClientRect().left - row.getBoundingClientRect().left;
    title.style.left = `${Math.max(0, left)}px`;
  }
}

/**
 * Relabels and groups the viewer's layer buttons; does nothing unless all eight are found.
 * @param {HTMLElement} nav - the viewer's layer nav, #lv-layers.
 * @returns {boolean} whether the buttons were regrouped.
 */
export function regroupLayerButtons(nav) {
  const buttons = [...nav.children];
  const isButtons = buttons.every((button) => button.tagName === "BUTTON");
  const layers = isButtons ? relabel(buttons.map((button) => button.textContent)) : null;
  if (!layers) return false;
  buttons.forEach((button, at) => {
    const { label, group, name } = layers[at];
    button.textContent = label;
    button.setAttribute("aria-label", name);
    button.classList.add(`layer-${group}`);
  });
  nav.classList.add("layer-groups");
  let row = nav.previousElementSibling;
  if (!row?.classList.contains("layer-group-titles")) {
    row = document.createElement("p");
    row.className = "layer-group-titles";
    row.setAttribute("aria-hidden", "true");
    for (const [group, title] of Object.entries(GROUP_TITLES)) {
      const span = document.createElement("span");
      span.className = `layer-group-${group}`;
      span.dataset.group = group;
      span.textContent = title;
      row.append(span);
    }
    nav.before(row);
    window.addEventListener("resize", () => placeTitles(nav, row));
    nav.addEventListener("scroll", () => placeTitles(nav, row), { passive: true });
  }
  placeTitles(nav, row);
  return true;
}

// The viewer refills the nav whenever a dataset loads, so regroup after every refill.
if (typeof document !== "undefined") {
  const nav = document.getElementById("lv-layers");
  if (nav) {
    new MutationObserver(() => regroupLayerButtons(nav)).observe(nav, { childList: true });
    regroupLayerButtons(nav);
  }
}
