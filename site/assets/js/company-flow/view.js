/**
 * The workflow player's views, as HTML text: the current step, the company
 * map, the list of steps and the run's record of what the checkpoint did.
 * Plain strings with every value from the export escaped, so player.js can
 * show them and the tests can read them in Node exactly as a visitor would.
 */
import { outcomeNames, splitPayload, stepValues, summarizeRun, zoneOf, zones } from "./data.js";

const escapes = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (text) => String(text).replace(/[&<>"']/g, (character) => escapes[character]);

const statusNames = { hidden: "Hidden by the checkpoint", leaked: "Leaked", clear: "In clear" };
/** Above this many, the values in clear fold away so the hidden and leaked ones stay in view. */
const foldClearValuesAbove = 6;

/** A button that moves the replay to a step; player.js handles every [data-step] click. */
const stepButton = (step) =>
  `<button type="button" class="flow-step-link" data-step="${step}">Step ${step}</button>`;

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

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

function valueItem(model, { id, status }) {
  const { label, value } = model.value(id);
  return `<li class="flow-value flow-value-${status}"><span class="flow-value-status">${statusNames[status]}</span> <span class="flow-value-label">${esc(label)}</span> ${esc(value)}</li>`;
}

function valueList(model, event) {
  const all = stepValues(event);
  if (all.length === 0) return `<p class="muted">No private value is in this text.</p>`;
  const clear = all.filter(({ status }) => status === "clear");
  const flagged = all.filter(({ status }) => status !== "clear");
  const items = (values) => values.map((value) => valueItem(model, value)).join("");
  if (clear.length <= foldClearValuesAbove) return `<ul class="flow-values">${items(all)}</ul>`;
  const folded = `<details><summary>${plural(clear.length, "private value")} in clear, for a receiver allowed to see them</summary><ul class="flow-values">${items(clear)}</ul></details>`;
  return (flagged.length ? `<ul class="flow-values">${items(flagged)}</ul>` : "") + folded;
}

function payload(model, event) {
  const inText = stepValues(event)
    .filter(({ status }) => status !== "hidden")
    .map(({ id, status }) => ({ text: model.value(id).value, status }));
  const parts = splitPayload(event.payload, inText).map(({ text, mark }) =>
    mark ? `<mark class="flow-mark-${mark}">${esc(text)}</mark>` : esc(text),
  );
  return `<pre class="flow-payload">${parts.join("")}</pre>`;
}

/**
 * The company map for one step: every node the run touches, in its zone,
 * with the step's sender, receiver and any node passed on the way marked.
 */
export function renderMap(model, run, index) {
  const event = run.events[index];
  const roles = new Map([
    [event.from, "sends"],
    [event.to, "receives"],
  ]);
  if (event.via) roles.set(event.via, "passed on the way");
  const leakedTo = new Set(run.leaks.filter((leak) => leak.step <= event.step).map((leak) => leak.node_id));
  const nodes = new Map();
  for (const { from, from_kind, to, to_kind, via, via_kind } of run.events) {
    for (const [id, kind] of [
      [from, from_kind],
      [via, via_kind],
      [to, to_kind],
    ]) {
      if (id && !nodes.has(id)) nodes.set(id, zoneOf(kind));
    }
  }
  const columns = zones.map(({ id: zone, name }) => {
    const items = [...nodes]
      .filter(([, nodeZone]) => nodeZone === zone)
      .map(([id]) => {
        const role = roles.get(id);
        const classes = [
          "flow-node",
          role ? `flow-node-${role.split(" ")[0]}` : "",
          leakedTo.has(id) ? "flow-node-leaked" : "",
        ];
        const roleText = role ? ` <span class="flow-node-role">${role}</span>` : "";
        const leakText = leakedTo.has(id) ? ` <span class="flow-node-role">received a leak</span>` : "";
        return `<li class="${classes.filter(Boolean).join(" ")}">${esc(model.nodeName(id))}${roleText}${leakText}</li>`;
      });
    return `<div class="flow-zone"><p class="flow-zone-name">${name}</p><ul>${items.join("")}</ul></div>`;
  });
  return `<div class="flow-map">${columns.join("")}</div>`;
}

/**
 * The current step: what moved, from where to where, why it was held, the
 * private values in its text and the text itself with placeholders marked.
 */
export function renderStep(model, run, index) {
  const event = run.events[index];
  const zoneName = (kind) => zones.find(({ id }) => id === zoneOf(kind)).name.toLowerCase();
  const via = event.via ? `, passing ${esc(model.nodeName(event.via))}` : "";
  const hiddenBadge = event.redacted.length
    ? ` <span class="flow-kind flow-kind-hidden">${plural(event.redacted.length, "value")} hidden</span>`
    : "";
  const note = event.note
    ? `<p class="flow-note flow-note-${esc(event.kind)}"><strong>Checkpoint note:</strong> ${esc(event.note)}</p>`
    : "";
  return [
    `<h4 tabindex="-1">Step ${event.step} of ${run.events.length}: ${esc(event.title)}</h4>`,
    `<p class="flow-badges"><span class="flow-kind flow-kind-${esc(event.kind)}">${outcomeNames[event.kind] ?? esc(event.kind)}</span>${hiddenBadge}</p>`,
    `<p class="flow-route">From <strong>${esc(model.nodeName(event.from))}</strong> (${zoneName(event.from_kind)}) to <strong>${esc(model.nodeName(event.to))}</strong> (${zoneName(event.to_kind)})${via}.</p>`,
    note,
    renderMap(model, run, index),
    `<h4>Private values in this text</h4>`,
    valueList(model, event),
    `<h4>The text</h4>`,
    payload(model, event),
  ].join("");
}

/** Every step of the run as a button, with the current one marked. */
export function renderTimeline(model, run, index) {
  const items = run.events.map((event, position) => {
    const current = position === index ? ` aria-current="step"` : "";
    const route = `${esc(model.nodeName(event.from))} to ${esc(model.nodeName(event.to))}`;
    return `<li><button type="button" class="flow-kind-${esc(event.kind)}" data-step="${event.step}"${current}><span class="flow-timeline-step">${event.step}</span> ${esc(event.title)} <span class="flow-timeline-route">${route}</span></button></li>`;
  });
  return `<ol class="flow-timeline">${items.join("")}</ol>`;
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
