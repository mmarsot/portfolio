/**
 * The workflow player's views around the map, as HTML text: the short brief
 * of a run, the step line above the map, and the line announced at each step.
 * The map is in diagram.js and the panel under it in inspect.js and
 * node-view.js.
 */
import { esc, plural } from "./html.js";
import { summarizeRun } from "./data.js";

/**
 * The line a screen reader announces when the replay moves.
 * @param {object} run - one run of the export.
 * @param {number} index - the current event, counted from 0.
 * @returns {string} e.g. "Step 9 of 17: held for review."
 */
export function statusText(run, index) {
  const event = run.events[index];
  const end = index === run.events.length - 1 ? " End of the run." : "";
  return `Step ${event.step} of ${run.events.length}: ${event.title}.${end}`;
}

/** A step's recorded title, readable: "provider_prompt → detector" becomes "provider prompt". */
const rowTitle = (event) => event.title.replace(/\s*→\s*detector$/, "").replace(/_/g, " ");

/**
 * The step line above the map: every step as a small button in one row, the
 * current one marked; the row scrolls sideways when the run is long.
 */
export function renderStrip(run, index) {
  const items = run.events.map((event, position) => {
    const current = position === index ? ` aria-current="step"` : "";
    const flag =
      event.kind !== "ok" || event.redacted.length
        ? `<span class="flow-pill-flag" aria-hidden="true"></span>`
        : "";
    return `<li><button type="button" class="flow-pill flow-kind-${esc(event.kind)}${event.redacted.length ? " flow-pill-hidden" : ""}" data-step="${event.step}"${current}><span class="flow-pill-step">${event.step}</span> ${esc(rowTitle(event))}${flag}</button></li>`;
  });
  return `<ol class="flow-strip">${items.join("")}</ol>`;
}

/** "a, b and c", joining whole items, so a comma inside a name stays a comma. */
const listOf = (items) =>
  items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : items[0];

/** The run in three short lines: what happens, what the checkpoint did, and the result. */
export function renderBrief(model, run) {
  const summary = summarizeRun(run);
  const hiddenCount = summary.hidden.reduce((total, event) => total + event.redacted.length, 0);
  const did = [
    summary.held.length ? `held ${plural(summary.held.length, "reply")} for a person to check` : "",
    summary.refused.length ? `refused ${plural(summary.refused.length, "send")}` : "",
    hiddenCount
      ? `hid ${plural(hiddenCount, "private value")} from ${summary.hidden.map((event) => esc(model.nodeName(event.to))).join(" and ")}`
      : "",
  ].filter(Boolean);
  const result = summary.leaks.length
    ? `<strong>${plural(summary.leaks.length, "leak")}:</strong> a private value reached someone who may not see it.`
    : `<strong>No leaks:</strong> every private value reached only people allowed to see it.`;
  return [
    `<p><strong>What happens:</strong> ${esc(run.summary)}</p>`,
    `<p><strong>The checkpoint</strong> ${did.length ? listOf(did) : "found nothing to hide or hold"}.</p>`,
    `<p class="flow-brief-result flow-brief-${summary.leaks.length ? "leak" : "clean"}">${result}</p>`,
  ].join("");
}

/**
 * The tint of the caption above the map, in the order whatHappened reads a
 * step: a leak or a refusal first, then a send held for a person, then values
 * hidden by placeholders, else a plain step.
 * @param {{ leaked: string[], redacted: string[], kind: string }} event - one step of a run.
 * @returns {"leak" | "held" | "hidden" | "plain"}
 */
export function stepTone(event) {
  if (event.leaked.length || event.kind === "blocked") return "leak";
  if (event.kind === "warn") return "held";
  if (event.redacted.length) return "hidden";
  return "plain";
}
