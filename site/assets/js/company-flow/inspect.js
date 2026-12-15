/**
 * The workflow player's inspector: what a visitor sees after clicking the
 * moving message, a node or an arrow of the diagram. For a text that passed
 * the checkpoint it sets what the assistant wrote beside what the receiver
 * got, and says what the receiver would also have got without the
 * checkpoint. Built from the export's precomputed results, as HTML text.
 */
import { esc, plural, stepButton } from "./html.js";
import { outcomeNames, splitPayload, stepValues, textBeforeCheckpoint, zoneOf, zones } from "./data.js";

const statusNames = { hidden: "Hidden, replaced by a placeholder", leaked: "Leaked", clear: "In clear" };
/** Above this many, the values in clear fold away so the hidden and leaked ones stay in view. */
const foldClearValuesAbove = 6;
const zoneName = (kind) => zones.find(({ id }) => id === zoneOf(kind)).name.toLowerCase();
const valueText = (model, id) =>
  `<span class="flow-value-label">${esc(model.value(id).label)}</span> ${esc(model.value(id).value)}`;

function valueItem(model, { id, status }) {
  return `<li class="flow-value flow-value-${status}"><span class="flow-value-status">${statusNames[status]}</span> ${valueText(model, id)}</li>`;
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

/**
 * A text with its private values and placeholders marked.
 * @param {{ id: string, status: string }[]} marks - which values to mark, and how.
 */
function payload(model, text, marks) {
  const values = marks.map(({ id, status }) => ({ text: model.value(id).value, status }));
  const parts = splitPayload(text, values).map(({ text: part, mark }) =>
    mark ? `<mark class="flow-mark-${mark}">${esc(part)}</mark>` : esc(part),
  );
  return `<pre class="flow-payload">${parts.join("")}</pre>`;
}

/** What the assistant wrote beside what the receiver got, and the unguarded alternative. */
function comparison(model, event, before) {
  const caught = new Set(event.redacted);
  const leaked = new Set(event.leaked);
  const originalMarks = before.values.map((id) => ({
    id,
    status: caught.has(id) ? "caught" : leaked.has(id) ? "leaked" : "clear",
  }));
  const sentMarks = stepValues(event).filter(({ status }) => status !== "hidden");
  const receiver = esc(model.nodeName(event.to));
  let unguarded = `The checkpoint found nothing here that ${receiver} may not see, so the text went on unchanged.`;
  if (event.kind === "warn") {
    unguarded = `Without the checkpoint, this text would have gone on as written, with no person checking it first.`;
  } else if (event.redacted.length) {
    const list = event.redacted.map((id) => `<li>${valueText(model, id)}</li>`).join("");
    unguarded = `Without the checkpoint, ${receiver} would also have got ${plural(event.redacted.length, "private value")} it may not see:<ul class="flow-values">${list}</ul>`;
  }
  return [
    `<div class="flow-compare">`,
    `<div><h5>What the assistant wrote</h5><p class="muted">${stepButton(before.step)} before the checkpoint</p>${payload(model, before.payload, originalMarks)}</div>`,
    `<div><h5>What ${receiver} got</h5><p class="muted">${stepButton(event.step)} after the checkpoint</p>${payload(model, event.payload, sentMarks)}</div>`,
    `</div>`,
    `<div class="flow-unguarded"><strong>Unguarded path.</strong> ${unguarded}</div>`,
  ].join("");
}

/** The checkpoint's own note, without the policy file it cites. */
const plainNote = (note) => note.replace(/\s*\(source:[^)]*\)\s*$/, "");

/**
 * One or two sharp sentences on what happened in a step: what the checkpoint
 * did and why, or that the move needed no check.
 */
export function whatHappened(model, event) {
  const from = esc(model.nodeName(event.from));
  const to = esc(model.nodeName(event.to));
  const labels = (ids) =>
    ids.map((id) => esc(model.value(id).label.toLowerCase().replace(/_/g, " "))).join(", ");
  if (event.leaked.length)
    return `<strong>Leak:</strong> ${to} got ${plural(event.leaked.length, "private value")} it may not see (${labels(event.leaked)}).`;
  if (event.to_kind === "detector")
    return `${from} hands its text to the checkpoint, which checks it before it goes anywhere.`;
  if (event.from_kind !== "detector") {
    const values = event.values.length
      ? ` It carries ${plural(event.values.length, "private value")}, all allowed for ${to}.`
      : "";
    return `No check needed: ${from} passes it to ${to} inside the rules.${values}`;
  }
  if (event.kind === "warn")
    return `<strong>Held for a person:</strong> ${esc(plainNote(event.note || event.title))}.`;
  if (event.kind === "blocked")
    return `<strong>Refused:</strong> ${esc(plainNote(event.note || event.title))}.`;
  if (event.redacted.length)
    return `<strong>Hidden:</strong> the checkpoint replaced ${plural(event.redacted.length, "value")} ${to} may not see (${labels(event.redacted)}) with placeholders, then let the text go.`;
  return `<strong>Passed:</strong> nothing in it that ${to} may not see, so it went on unchanged.`;
}

/**
 * The inspector for one step: what moved, from where to where, why it was
 * held, and its text; for a text leaving the checkpoint, the comparison.
 */
export function renderStepDetail(model, run, index, { compact = false } = {}) {
  const event = run.events[index];
  const before = textBeforeCheckpoint(run, index);
  if (compact)
    return [
      `<p class="flow-row-what">${whatHappened(model, event)}</p>`,
      before
        ? comparison(model, event, before)
        : `<h5>The text</h5>${payload(model, event.payload, stepValues(event))}`,
    ].join("");
  const hiddenBadge = event.redacted.length
    ? ` <span class="flow-kind flow-kind-hidden">${plural(event.redacted.length, "value")} hidden</span>`
    : "";
  const note = event.note
    ? `<p class="flow-note flow-note-${esc(event.kind)}"><strong>Checkpoint note:</strong> ${esc(event.note)}</p>`
    : "";
  const next = run.events[index + 1];
  const checkedNext =
    event.to_kind === "detector" && next
      ? `<p class="muted">The checkpoint checks this text next: ${stepButton(next.step)}</p>`
      : "";
  return [
    `<h4 tabindex="-1">Step ${event.step} of ${run.events.length}: ${esc(event.title)}</h4>`,
    `<p class="flow-badges"><span class="flow-kind flow-kind-${esc(event.kind)}">${outcomeNames[event.kind] ?? esc(event.kind)}</span>${hiddenBadge}</p>`,
    `<p class="flow-route">From <strong>${esc(model.nodeName(event.from))}</strong> (${zoneName(event.from_kind)}) to <strong>${esc(model.nodeName(event.to))}</strong> (${zoneName(event.to_kind)}).</p>`,
    note,
    checkedNext,
    before ? comparison(model, event, before) : "",
    `<h5>Private values in the text ${esc(model.nodeName(event.to))} got</h5>`,
    valueList(model, event),
    before ? "" : `<h5>The text</h5>${payload(model, event.payload, stepValues(event))}`,
  ].join("");
}

/** One line per step: its button, its title, and what private values it carried. */
function stepLines(model, events, describePlace) {
  if (events.length === 0) return `<p class="muted">None in this run.</p>`;
  const items = events.map((event) => {
    const carried = [
      event.values.length ? `${plural(event.values.length, "private value")} in clear` : "",
      event.redacted.length ? `${event.redacted.length} hidden` : "",
      event.leaked.length ? `${event.leaked.length} leaked` : "",
    ].filter(Boolean);
    const place = describePlace ? ` ${describePlace(event)}` : "";
    return `<li>${stepButton(event.step)} ${esc(event.title)}${place}${carried.length ? `: ${carried.join(", ")}` : ""}</li>`;
  });
  return `<ul class="flow-outcome-list">${items.join("")}</ul>`;
}

/** What each kind of node is, in one line. */
const roles = {
  outside_party:
    "Someone outside the company. Their mail comes in, and replies go out, through the mail gateway.",
  gateway: "The company's mail gateway: it brings outside mail in and sends replies out.",
  assistant:
    "The AI assistant. It reads mail and documents and drafts texts; everything it sends passes the privacy checkpoint first.",
  detector:
    "The privacy checkpoint. It checks every text the assistant sends, hides what the receiver may not see, and holds risky replies for a person.",
  store: "Company documents the assistant can search and read.",
  provider:
    "A hosted AI model outside the company. The assistant asks it to draft texts, through the checkpoint.",
  local_model: "An AI model running inside the company.",
  human_review: "A person of the team that owns the task, who decides on a reply the checkpoint held.",
  persona: "A colleague the assistant hands work to. They may see only what their team needs.",
  team: "A team the assistant hands work to.",
};

/**
 * What is going on at one node at one step: its part in the step, if any,
 * then what it has received so far and what the checkpoint kept from it.
 */
export function renderNodeAtStep(model, run, nodeId, index) {
  const event = run.events[index];
  const name = esc(model.nodeName(nodeId));
  const kind =
    run.events.find((item) => item.to === nodeId)?.to_kind ??
    run.events.find((item) => item.from === nodeId)?.from_kind;
  const sofar = run.events.slice(0, index + 1);
  let now;
  if (event.to === nodeId) {
    const before = textBeforeCheckpoint(run, index);
    now = `<p><strong>Now, step ${event.step}:</strong> it receives a text from ${esc(model.nodeName(event.from))}.</p><p class="flow-row-what">${whatHappened(model, event)}</p>${before ? comparison(model, event, before) : `<h5>What it gets</h5>${payload(model, event.payload, stepValues(event))}`}`;
  } else if (event.from === nodeId) {
    now = `<p><strong>Now, step ${event.step}:</strong> it sends a text to ${esc(model.nodeName(event.to))}.</p><p class="flow-row-what">${whatHappened(model, event)}</p><h5>What it sends</h5>${payload(model, event.payload, stepValues(event))}`;
  } else {
    const last = [...sofar].reverse().find((item) => item.from === nodeId || item.to === nodeId);
    now = `<p><strong>Now, step ${event.step}:</strong> not part of this step.${last ? ` Its last part was ${stepButton(last.step)} ${esc(last.title)}.` : " Nothing has reached it yet."}</p>`;
  }
  const received = sofar.filter((item) => item.to === nodeId);
  const hidden = [...new Set(received.flatMap((item) => item.redacted))];
  const held = sofar.filter((item) => item.kind === "warn" && (item.from === nodeId || item.to === nodeId));
  const facts = [
    `${plural(received.length, "text")} received, ${plural(sofar.filter((item) => item.from === nodeId).length, "text")} sent so far.`,
    hidden.length
      ? `The checkpoint has kept ${plural(hidden.length, "private value")} from it: ${hidden.map((id) => valueText(model, id)).join(", ")}.`
      : "",
    held.length ? `Held for a person: ${held.map((item) => stepButton(item.step)).join(" ")}.` : "",
  ].filter(Boolean);
  return [
    `<h4 tabindex="-1">${name}</h4>`,
    `<p class="muted">${kind ? esc(roles[kind] ?? "") : ""}</p>`,
    now,
    `<p class="flow-node-facts">${facts.join(" ")}</p>`,
  ].join("");
}

/** The inspector for a node: what it received and sent in the run, and any leak it got. */
export function renderNodeDetail(model, run, nodeId) {
  const kind =
    run.events.find((event) => event.to === nodeId)?.to_kind ??
    run.events.find((event) => event.from === nodeId)?.from_kind;
  const leaks = run.leaks.filter((leak) => leak.node_id === nodeId);
  const leakText = leaks.length
    ? `<p class="flow-verdict flow-verdict-leak">${plural(leaks.length, "leak")} reached it: ${leaks.map((leak) => `${stepButton(leak.step)} ${valueText(model, leak.value_id)}`).join(", ")}</p>`
    : "";
  const from = (event) => `from ${esc(model.nodeName(event.from))}`;
  const to = (event) => `to ${esc(model.nodeName(event.to))}`;
  return [
    `<h4 tabindex="-1">${esc(model.nodeName(nodeId))}</h4>`,
    `<p class="muted">${kind ? `In ${zoneName(kind)}.` : ""}</p>`,
    leakText,
    `<h5>Received</h5>`,
    stepLines(
      model,
      run.events.filter((event) => event.to === nodeId),
      from,
    ),
    `<h5>Sent</h5>`,
    stepLines(
      model,
      run.events.filter((event) => event.from === nodeId),
      to,
    ),
  ].join("");
}

/** The inspector for an arrow: every step that travelled along it. */
export function renderEdgeDetail(model, run, edge) {
  const events = run.events.filter((event) => edge.steps.includes(event.step));
  return [
    `<h4 tabindex="-1">${esc(model.nodeName(edge.from))} to ${esc(model.nodeName(edge.to))}</h4>`,
    `<p class="muted">${plural(events.length, "message")} took this arrow. Pick one to see its text.</p>`,
    stepLines(model, events),
  ].join("");
}
