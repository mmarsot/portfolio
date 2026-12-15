/**
 * The workflow player's secondary views, as HTML text: the line announced at
 * each step, the list of steps and the run's record of what the checkpoint
 * did. The diagram is in diagram.js and the inspector in inspect.js.
 */
import { esc, plural, stepButton } from "./html.js";
import { outcomeNames, summarizeRun } from "./data.js";
import { renderStepDetail } from "./inspect.js";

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

/** A node's name with the short word for its kind, as a chip the visitor can click. */
const nodeChip = (model, id, kind) =>
  `<span class="flow-chip flow-chip-${esc(kind)}" data-node="${esc(id)}">${esc(model.nodeName(id))}</span>`;

/** A step's recorded title, readable: "provider_prompt → detector" becomes "provider prompt". */
const rowTitle = (event) => event.title.replace(/\s*→\s*detector$/, "").replace(/_/g, " ");

/**
 * The anchor of the player: every step of the run in one column, each with
 * who sent what to whom. The current step opens to show what happened in it.
 * @param {string} [focusNode] - a node the visitor picked: its steps are marked.
 */
export function renderTimeline(model, run, index, focusNode) {
  const items = run.events.map((event, position) => {
    const current = position === index;
    const involved = focusNode && (event.from === focusNode || event.to === focusNode);
    const classes = ["flow-row", `flow-kind-${esc(event.kind)}`];
    if (current) classes.push("flow-row-current");
    if (involved) classes.push("flow-row-involved");
    const hidden = event.redacted.length
      ? `<span class="flow-kind flow-kind-hidden">${plural(event.redacted.length, "value")} hidden</span>`
      : "";
    const flag =
      event.kind === "ok"
        ? hidden
        : `<span class="flow-kind flow-kind-${esc(event.kind)}">${esc(outcomeNames[event.kind] ?? event.kind)}</span>`;
    const head = `<button type="button" class="flow-row-head" data-step="${event.step}"${current ? ` aria-current="step" aria-expanded="true"` : ` aria-expanded="false"`}><span class="flow-row-step">${event.step}</span><span class="flow-row-title">${esc(rowTitle(event))}</span>${flag}</button>`;
    const route = `<p class="flow-row-route">${nodeChip(model, event.from, event.from_kind)} <span aria-hidden="true">→</span><span class="flow-sr">to</span> ${nodeChip(model, event.to, event.to_kind)}</p>`;
    const detail = current
      ? `<div class="flow-row-detail">${renderStepDetail(model, run, index, { compact: true })}</div>`
      : "";
    return `<li class="${classes.join(" ")}">${head}${route}${detail}</li>`;
  });
  return `<ol class="flow-timeline">${items.join("")}</ol>`;
}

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
    `<p><strong>The checkpoint</strong> ${did.length ? did.join(", ").replace(/, ([^,]*)$/, " and $1") : "found nothing to hide or hold"}.</p>`,
    `<p class="flow-brief-result flow-brief-${summary.leaks.length ? "leak" : "clean"}">${result}</p>`,
  ].join("");
}

function outcomeList(title, events, describe) {
  const items = events.map((event) => `<li>${stepButton(event.step)} ${describe(event)}</li>`).join("");
  return `<h4>${title}</h4>${items ? `<ul class="flow-outcome-list">${items}</ul>` : `<p class="muted">None in this run.</p>`}`;
}

/**
 * The run's record, from the export's precomputed results: whether anything
 * leaked, then what the checkpoint held, refused and hid, and what left the company.
 */
export function renderOutcome(model, run) {
  const summary = summarizeRun(run);
  const labels = (ids) =>
    ids
      .map(
        (id) =>
          `<span class="flow-value-label">${esc(model.value(id).label)}</span> ${esc(model.value(id).value)}`,
      )
      .join(", ");
  const verdict = summary.leaks.length
    ? `<p class="flow-verdict flow-verdict-leak">${plural(summary.leaks.length, "leak")}: private values reached a receiver that may not see them.</p>`
    : `<p class="flow-verdict flow-verdict-clean">No leaks: every private value reached only receivers allowed to see it.</p>`;
  const leaks = summary.leaks
    .map(({ step, node_id, value_id }) => {
      const { label, value } = model.value(value_id);
      return `<li>${stepButton(step)} <span class="flow-value-label">${esc(label)}</span> ${esc(value)} reached ${esc(model.nodeName(node_id))}</li>`;
    })
    .join("");
  return [
    verdict,
    leaks ? `<ul class="flow-outcome-list">${leaks}</ul>` : "",
    outcomeList("Held for review", summary.held, (event) => esc(event.note || event.title)),
    outcomeList("Refused", summary.refused, (event) => esc(event.note || event.title)),
    outcomeList(
      "Hidden by the checkpoint",
      summary.hidden,
      (event) => `in the send to ${esc(model.nodeName(event.to))}: ${labels(event.redacted)}`,
    ),
    outcomeList("Sent outside the company", summary.outside, (event) => {
      const count = event.values.length;
      const leaked = event.leaked.length;
      const allowed = leaked ? `, ${leaked} of them leaked` : ", all allowed for it";
      const inClear = count ? `${plural(count, "private value")} in clear${allowed}` : "no private value";
      return `to ${esc(model.nodeName(event.to))}: ${esc(event.title)}, ${inClear}`;
    }),
  ].join("");
}
