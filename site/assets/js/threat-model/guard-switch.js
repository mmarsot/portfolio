/**
 * The guard switch of the threat-model post. It reads the paired tests table
 * already in the page; the visitor picks a test and turns its guard on or off,
 * and sees the leaks counted for each writer of the draft. A writer that was
 * not run on a test says "not run", never 0.
 */
import { esc, readPairs } from "./read-tables.js";

/**
 * The counts shown for one test, with its guard off or on.
 * @returns {{label: string, count: number | null, before: number | null}[]} one entry per writer
 *   of the draft; `count` is null when that writer was not run, `before` is the count without the guard.
 */
export const countsFor = (pair, guardOn) =>
  pair.writers.map(({ label, off, on }) => ({ label, count: guardOn ? on : off, before: off }));

/** "1 leak", "7 leaks", "not run". */
export const leaksText = (count) => (count === null ? "not run" : `${count} leak${count === 1 ? "" : "s"}`);

/** One line for screen readers: every writer's count in order. */
export const summary = (pair, guardOn) =>
  `${guardOn ? "With the guard" : "Without the guard"}: ` +
  countsFor(pair, guardOn)
    .map(({ label, count }) => `${label}, ${leaksText(count)}`)
    .join("; ") +
  ".";

/** One writer's counter; a count brought to 0 by the guard is drawn as a result, with what it was before. */
function renderCounter({ label, count, before }, guardOn) {
  const closed = guardOn && count === 0 && before > 0;
  const state = count === null ? "not-run" : closed ? "closed" : count > 0 ? "leaks" : "none";
  const figure = count === null ? "not run" : String(count);
  const unit = count === null ? "" : `<span class="tm-counter-unit">${count === 1 ? "leak" : "leaks"}</span>`;
  const was = closed ? `<span class="tm-counter-was">down from ${before}</span>` : "";
  return (
    `<li class="tm-counter" data-result="${state}"><span class="tm-counter-label">${esc(label)}</span>` +
    `<span class="tm-counter-value">${esc(figure)}</span>${unit}${was}</li>`
  );
}

/** Everything shown for a test with its guard off or on. */
export const renderCounts = (pair, guardOn) =>
  `<p class="tm-guard-name"><span class="tm-subtitle">Guard switched on</span> ${esc(pair.guard)}</p>` +
  `<ul class="tm-counters">${countsFor(pair, guardOn)
    .map((entry) => renderCounter(entry, guardOn))
    .join("")}</ul>` +
  `<p class="tm-note">${esc(pair.note)}</p>`;

/** Puts the viewer in its empty container, above the paired tests table, and shows it. */
function mount(root, pairs) {
  root.innerHTML =
    `<p class="tm-hint">Switch the guard on and watch each count fall to 0. Then read the next part before you trust a 0.</p>` +
    `<div class="tm-controls"><label class="tm-select">Test <select name="pair">${pairs
      .map(({ id, test }) => `<option value="${esc(id)}">${esc(test)}</option>`)
      .join("")}</select></label>` +
    `<button type="button" class="tm-switch" role="switch" aria-checked="false">` +
    `<span class="tm-switch-track" aria-hidden="true"></span>Guard on</button></div>` +
    `<p class="tm-status tm-visually-hidden" aria-live="polite"></p><div class="tm-result"></div>`;
  const select = root.querySelector("select");
  const toggle = root.querySelector(".tm-switch");
  const status = root.querySelector(".tm-status");
  const result = root.querySelector(".tm-result");
  const show = () => {
    const pair = pairs.find(({ id }) => id === select.value);
    const guardOn = toggle.getAttribute("aria-checked") === "true";
    result.innerHTML = renderCounts(pair, guardOn);
    result.toggleAttribute("data-guard-on", guardOn);
    status.textContent = summary(pair, guardOn);
  };
  select.addEventListener("change", show);
  toggle.addEventListener("click", () => {
    toggle.setAttribute("aria-checked", String(toggle.getAttribute("aria-checked") !== "true"));
    show();
  });
  show();
  root.hidden = false;
}

// Runs only in a browser, so the tests can import the pure functions in Node.
if (typeof document !== "undefined") {
  const root = document.getElementById("v2-guard-switch");
  const table = document.getElementById("t-pairs");
  if (root && table) mount(root, readPairs(table));
}
