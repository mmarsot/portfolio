/**
 * Part 3's swap player: one panel per order with the chair score after each switch (draw.js),
 * whose x-axis is a slider. Moving either thumb, or clicking a step in either plot, picks a region;
 * both panels draw its switch in the accent colour and the other thumb moves to its step in that
 * order. Four viewers show the scene before and after the switch in each order, the titles above
 * them give the scores (selection.js), and a box beside each row gives the jump; in the last row,
 * the strip of the region's 64 jumps (draw.js) ends at the box of their mean, its credit. The boxes
 * share one colour scale fixed for the pair (boxes.js). One hidden line reads it all out once per
 * selection. Without JavaScript, or if the data file fails to load, the figure keeps its markup:
 * the static panels and strip, and the default region's views and boxes.
 */
import { buildPanel, buildStrip } from "./draw.js";
import { nearestStep, panelFrame } from "./layout.js";
import { announcement, boxesFor } from "./boxes.js";
import { ORDERS, firstStepOf, placeOf, rowTitle, stepText, viewersFor } from "./selection.js";

/** How long a thumb must rest before the four viewers fetch their bundles. */
const SETTLE_MS = 150;

for (const figure of document.querySelectorAll(".swap-player[data-swap]")) start(figure);

/** Reads the figure's parts and its data, draws the panels and shows them in place of the picture. */
async function start(figure) {
  const still = figure.querySelector(".swap-chart");
  const chart = figure.querySelector(".swap-panels");
  const stripBox = figure.querySelector(".swap-strip");
  const panels = ORDERS.map(({ key }) => ({
    key,
    box: figure.querySelector(`.swap-panel[data-order='${key}']`),
    axis: figure.querySelector(`.swap-axis[data-order='${key}']`),
    line: figure.querySelector(`.swap-line[data-order='${key}'] > .swap-line-rest`),
  }));
  const cells = [...figure.querySelectorAll(".swap-row > .view-cell")];
  const boxes = ["first", "second", "credit"].map((key) =>
    figure.querySelector(`.swap-box[data-box='${key}']`),
  );
  const values = boxes.map((box) => box?.querySelector(".swap-box-value"));
  const spoken = figure.querySelector(".swap-announce");
  const parts = [...panels.flatMap(({ box, axis, line }) => [box, axis, line]), ...values, spoken];
  if (!still || !chart || !stripBox || parts.some((part) => !part) || cells.length !== 4) return;
  let data;
  try {
    const response = await fetch(figure.dataset.swap);
    if (!response.ok) return;
    data = await response.json();
  } catch {
    return;
  }
  const folder = figure.dataset.swap.replace(/[^/]*$/, "");
  for (const panel of panels) {
    Object.assign(panel, buildPanel(document, data, panel.key));
    panel.box.prepend(panel.plot);
    panel.box.append(panel.ticks);
  }
  const strip = buildStrip(document, data, stripBox);
  // The strip replaces its still picture; the credit line above it, with its term note, is static.
  stripBox.replaceChildren(strip.svg);
  // The markup shows the first thumb's default region; a browser may have restored other values.
  let viewersAt = Number(panels[0].axis.getAttribute("value"));
  let timer = 0;

  // The first drawing matches the markup: nothing new to read out until the reader picks.
  const choose = (wanted, speak = true) => {
    const step = Math.min(data.steps.first.length, Math.max(1, Math.round(wanted)));
    const place = placeOf(data, step);
    for (const panel of panels) {
      panel.axis.value = String(place[panel.key]);
      panel.axis.setAttribute("aria-valuetext", stepText(data, step));
      panel.show(step);
      panel.line.textContent = rowTitle(data, step, panel.key).rest;
    }
    strip.show(step);
    boxesFor(data, step).forEach(({ text, level }, index) => {
      values[index].textContent = text;
      boxes[index].dataset.level = String(level);
    });
    if (speak) spoken.textContent = announcement(data, step);
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (step === viewersAt) return;
      viewersAt = step;
      showViewers(cells, viewersFor(data, step, folder));
    }, SETTLE_MS);
  };

  const at = panelFrame();
  for (const panel of panels) {
    panel.axis.addEventListener("input", () =>
      choose(firstStepOf(data, panel.key, Number(panel.axis.value))),
    );
    panel.plot.addEventListener("click", (event) => {
      const matrix = panel.plot.getScreenCTM();
      if (!matrix) return;
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      const step = nearestStep(data.tracks[panel.key], at, point.x, point.y);
      if (step) choose(firstStepOf(data, panel.key, step));
    });
  }
  still.remove();
  chart.hidden = false;
  choose(firstStepOf(data, "first", Number(panels[0].axis.value)), false);
}

/**
 * Puts a new viewer in each cell. A viewer reads its bundle once, so a new region gets new
 * viewers; they join the group before the old ones leave it, so the four keep the visitor's turn
 * and zoom. Each fetches its bundle when it comes near the screen: four bundles per region.
 */
function showViewers(cells, wanted) {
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
    viewer.setAttribute("frame", String(spec.frame));
    viewer.setAttribute("label", spec.label);
    before.before(viewer);
    old.push(before);
  });
  for (const viewer of old) viewer.remove();
}
