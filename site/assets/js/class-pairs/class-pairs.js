/**
 * Part 3's class-pair figure: the "From" and "To" menus choose two classes, and the six viewers
 * show three objects of each, coloured on the line between the two class averages (pairs.js).
 * Without JavaScript, or if the list of bundles fails to load, the menus stay hidden and the
 * figure keeps its markup: the chair and table pair, as still pictures or viewers.
 */
import { bundlesByClass, cellsFor, legendText, settlePair } from "./pairs.js";

for (const figure of document.querySelectorAll(".pair-figure[data-pairs]")) start(figure);

/** Reads the figure's parts and its list of bundles, then shows the menus. */
async function start(figure) {
  const controls = figure.querySelector(".pair-controls");
  const menus = { from: figure.querySelector(".pair-from-menu"), to: figure.querySelector(".pair-to-menu") };
  const sides = Object.keys(menus);
  const cells = [...figure.querySelectorAll(".pair-grid > .view-cell")];
  const legend = figure.querySelector(".pair-legend");
  if (!controls || !menus.from || !menus.to || !legend || cells.length === 0) return;
  let byClass;
  try {
    const response = await fetch(figure.dataset.pairs);
    if (!response.ok) return;
    byClass = bundlesByClass(await response.json());
  } catch {
    return;
  }
  const folder = figure.dataset.pairs.replace(/[^/]*$/, "");
  const classes = [...menus.from.options].map((option) => option.value);
  // The markup shows the menus' default pair; a browser may have restored other choices.
  const shown = {
    from: menus.from.querySelector("option[selected]")?.value,
    to: menus.to.querySelector("option[selected]")?.value,
  };
  const choose = (changed) => {
    const pair = settlePair({ from: menus.from.value, to: menus.to.value }, changed, classes);
    for (const side of sides) menus[side].value = pair[side];
    if (pair.from === shown.from && pair.to === shown.to) return;
    Object.assign(shown, pair);
    showPair(cells, cellsFor(pair.from, pair.to, byClass, folder));
    legend.textContent = legendText(pair.from, pair.to);
  };
  for (const side of sides) menus[side].addEventListener("change", () => choose(side));
  controls.hidden = false;
  choose(sides[0]);
}

/**
 * Puts a new viewer in each cell. A viewer reads its bundle once, so a new pair gets new viewers;
 * they join the group before the old ones leave it, so the six keep the visitor's turn and zoom.
 * Each new viewer fetches its bundle when it comes near the screen, so a pair costs six bundles.
 */
function showPair(cells, wanted) {
  const old = [];
  cells.forEach((cell, index) => {
    const before = cell.querySelector("pc-view");
    const spec = wanted[index];
    if (!before || !spec) return;
    const viewer = document.createElement("pc-view");
    for (const name of ["yaw", "tilt", "group"]) {
      if (before.hasAttribute(name)) viewer.setAttribute(name, before.getAttribute(name));
    }
    viewer.setAttribute("src", spec.src);
    viewer.setAttribute("channel", spec.channel);
    viewer.setAttribute("label", spec.label);
    before.before(viewer);
    old.push(before);
    cell.classList.toggle("pair-flip", spec.flip);
  });
  for (const viewer of old) viewer.remove();
}
