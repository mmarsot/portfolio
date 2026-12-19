/**
 * The coverage filter of the threat-model post. It reads the coverage table
 * already in the page and hides the rows that do not match the visitor's
 * choice of list, attack class and state, in place, so the table stays the
 * one source. A polite live line says how many rows are shown.
 */
import { esc, readCoverage } from "./read-tables.js";

/** The value of a filter that keeps every row. */
export const ALL = "all";
/** The attack class filter's value for threats that map to no class. */
export const NO_CLASS = "none";

/** The choices of the three filters, in the table's own order and words. */
export function coverageOptions(entries) {
  const unique = (pairs) => [...new Map(pairs).entries()].map(([value, label]) => ({ value, label }));
  const classes = [...new Set(entries.flatMap(({ classes }) => classes))].sort();
  return {
    lists: unique(entries.map(({ list, listName }) => [list, listName])),
    classes: [
      ...classes.map((id) => ({ value: id, label: id })),
      ...(entries.some(({ classes }) => classes.length === 0)
        ? [{ value: NO_CLASS, label: "No class" }]
        : []),
    ],
    states: unique(entries.map(({ state, stateName }) => [state, stateName])),
  };
}

/**
 * The rows that match every filter; a filter set to ALL keeps every row.
 * @param {{list?: string, attackClass?: string, state?: string}} filters
 */
export function filterCoverage(entries, { list = ALL, attackClass = ALL, state = ALL } = {}) {
  return entries.filter(
    (entry) =>
      (list === ALL || entry.list === list) &&
      (state === ALL || entry.state === state) &&
      (attackClass === ALL ||
        (attackClass === NO_CLASS ? entry.classes.length === 0 : entry.classes.includes(attackClass))),
  );
}

/** "Showing 12 of 48". */
export const showingText = (shown, total) => `Showing ${shown} of ${total}`;

/** One labelled select with an "all" choice first. */
const renderSelect = (name, label, allLabel, options) =>
  `<label class="tm-select">${esc(label)} <select name="${name}">` +
  `<option value="${ALL}">${esc(allLabel)}</option>` +
  options.map(({ value, label: text }) => `<option value="${esc(value)}">${esc(text)}</option>`).join("") +
  `</select></label>`;

/** Puts the filters in their empty container, above the coverage table, and shows them. */
function mount(root, entries) {
  const options = coverageOptions(entries);
  root.innerHTML =
    `<p class="tm-hint">Choose a state to see which threats still wait for a guard, and which are accepted risks.</p>` +
    `<div class="tm-controls">` +
    renderSelect("list", "List", "All lists", options.lists) +
    renderSelect("attackClass", "Attack class", "All classes", options.classes) +
    renderSelect("state", "State", "All states", options.states) +
    `<button type="button" class="tm-reset">Show all</button></div>` +
    `<p class="tm-status tm-count" aria-live="polite"></p>`;
  const selects = Array.from(root.querySelectorAll("select"));
  const count = root.querySelector(".tm-count");
  const apply = () => {
    const filters = Object.fromEntries(selects.map((select) => [select.name, select.value]));
    const shown = new Set(filterCoverage(entries, filters));
    for (const entry of entries) entry.row.hidden = !shown.has(entry);
    count.textContent = showingText(shown.size, entries.length);
    // A filter acts on the table below; open it if the visitor had folded it away.
    const folded = root.nextElementSibling;
    if (folded?.tagName === "DETAILS") folded.open = true;
  };
  root.addEventListener("change", apply);
  root.querySelector(".tm-reset").addEventListener("click", () => {
    for (const select of selects) select.value = ALL;
    apply();
  });
  count.textContent = showingText(entries.length, entries.length);
  root.hidden = false;
}

// Runs only in a browser, so the tests can import the pure functions in Node.
if (typeof document !== "undefined") {
  const root = document.getElementById("v3-coverage");
  const table = document.getElementById("t-coverage");
  if (root && table) mount(root, readCoverage(table));
}
