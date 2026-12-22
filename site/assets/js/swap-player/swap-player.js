/**
 * Part 3's swap player: the chair score after each switch in two orders, drawn as an inline SVG
 * (draw.js), where the reader picks a region by clicking a step of either line or with the
 * "Switch" slider; four viewers show the scene before and after that region's switch in each
 * order, and the lines under them give the scores, the jumps and the region's credit
 * (selection.js). Without JavaScript, or if the data file fails to load, the figure keeps its
 * markup: the static chart and the default region's four views, as still pictures or viewers.
 */
import { buildChart } from "./draw.js";
import { nearestStep } from "./layout.js";
import { creditLine, firstStepOf, rowLine, stepText, viewersFor } from "./selection.js";

/** How long the slider must rest before the four viewers fetch their bundles. */
const SETTLE_MS = 150;

for (const figure of document.querySelectorAll(".swap-player[data-swap]")) start(figure);

/** Reads the figure's parts and its data, draws the chart and shows the controls. */
async function start(figure) {
  const chartBox = figure.querySelector(".swap-chart");
  const controls = figure.querySelector(".swap-controls");
  const slider = figure.querySelector(".swap-step");
  const previous = figure.querySelector(".swap-previous");
  const next = figure.querySelector(".swap-next");
  const cells = [...figure.querySelectorAll(".swap-row > .view-cell")];
  const lines = {
    first: figure.querySelector(".swap-line[data-order='first']"),
    second: figure.querySelector(".swap-line[data-order='second']"),
  };
  const credit = figure.querySelector(".swap-credit");
  if (!chartBox || !controls || !slider || !previous || !next || !lines.first || !lines.second || !credit)
    return;
  if (cells.length !== 4) return;
  let data;
  try {
    const response = await fetch(figure.dataset.swap);
    if (!response.ok) return;
    data = await response.json();
  } catch {
    return;
  }
  const folder = figure.dataset.swap.replace(/[^/]*$/, "");
  const chart = buildChart(document, data);
  chartBox.replaceChildren(chart.svg);
  const last = data.steps.first.length;
  // The markup shows the default region's viewers; a browser may have restored another slider value.
  let viewersAt = Number(slider.getAttribute("value"));
  let timer = 0;

  const choose = (wanted) => {
    const step = Math.min(last, Math.max(1, Math.round(wanted)));
    slider.value = String(step);
    slider.setAttribute("aria-valuetext", stepText(data, step));
    // aria-disabled, not disabled: a disabled button would drop the keyboard's focus at either end.
    previous.setAttribute("aria-disabled", String(step === 1));
    next.setAttribute("aria-disabled", String(step === last));
    chart.show(step);
    lines.first.textContent = rowLine(data, step, "first");
    lines.second.textContent = rowLine(data, step, "second");
    credit.textContent = creditLine(data, step);
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (step === viewersAt) return;
      viewersAt = step;
      showViewers(cells, viewersFor(data, step, folder));
    }, SETTLE_MS);
  };

  slider.addEventListener("input", () => choose(Number(slider.value)));
  previous.addEventListener("click", () => choose(Number(slider.value) - 1));
  next.addEventListener("click", () => choose(Number(slider.value) + 1));
  chart.svg.addEventListener("click", (event) => {
    const matrix = chart.svg.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const hit = nearestStep(data.tracks, chart.at, point.x, point.y);
    if (hit) choose(firstStepOf(data, hit.order, hit.step));
  });
  controls.hidden = false;
  choose(Number(slider.value));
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
