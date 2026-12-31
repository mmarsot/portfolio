/**
 * What the workflow player shows under the map for a step: one or two sharp
 * sentences on what happened, then, for a text that passed the checkpoint,
 * what the assistant wrote beside what the receiver got and what the
 * receiver would also have got without the checkpoint. Built from the
 * export's precomputed results, as HTML text.
 */
import { esc, plural, stepButton } from "./html.js";
import { countKinds, splitPayload, stepValues, textBeforeCheckpoint } from "./data.js";

/** A private value as its label and its value, e.g. "EMAIL kestrel@…". */
export const valueText = (model, id) => {
  const { label, value } = model.value(id);
  return `<span class="flow-value-label">${esc(model.wording.nouns?.[label] ?? label)}</span> ${esc(value)}`;
};

/** What a page calls the place its texts are checked: "checkpoint", unless it says otherwise. */
export const checkName = (model) => model.wording.check ?? "checkpoint";

/**
 * A text with its private values and placeholders marked.
 * @param {{ id: string, status: string }[]} marks - which values to mark, and how.
 */
export function payload(model, text, marks) {
  const values = [
    ...marks.map(({ id, status }) => ({ text: model.value(id).value, status })),
    ...(model.wording.marks?.(text) ?? []),
  ];
  const parts = splitPayload(text, values).map(({ text: part, mark }) =>
    mark ? `<mark class="flow-mark-${mark}">${esc(part)}</mark>` : esc(part),
  );
  return `<pre class="flow-payload">${parts.join("")}</pre>`;
}

/** What the assistant wrote beside what the receiver got, and the unguarded alternative. */
export function comparison(model, event, before) {
  const caught = new Set(event.redacted);
  const leaked = new Set(event.leaked);
  const originalMarks = before.values.map((id) => ({
    id,
    status: caught.has(id) ? "caught" : leaked.has(id) ? "leaked" : "clear",
  }));
  const sentMarks = stepValues(event).filter(({ status }) => status !== "hidden");
  const receiver = esc(model.nodeName(event.to));
  const check = esc(checkName(model));
  let unguarded = `The ${check} found nothing here that ${receiver} may not see, so the text went on unchanged.`;
  if (event.kind === "warn") {
    unguarded = `Without the ${check}, this text would have gone on as written, with no person checking it first.`;
  } else if (event.redacted.length) {
    const list = event.redacted.map((id) => `<li>${valueText(model, id)}</li>`).join("");
    unguarded = `Without the ${check}, ${receiver} would also have got ${plural(event.redacted.length, "private value")} it may not see:<ul class="flow-values">${list}</ul>`;
  }
  return [
    `<div class="flow-compare">`,
    `<div><h5>What the assistant wrote</h5><p class="muted">${stepButton(before.step)} before the ${check}</p>${payload(model, before.payload, originalMarks)}</div>`,
    `<div><h5>What ${receiver} got</h5><p class="muted">${stepButton(event.step)} after the ${check}</p>${payload(model, event.payload, sentMarks)}</div>`,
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
  const told = model.wording.describe?.(model, event);
  if (told) return told;
  const from = esc(model.nodeName(event.from));
  const to = esc(model.nodeName(event.to));
  const kinds = (ids) => esc(countKinds(model, ids));
  if (event.leaked.length)
    return `<strong>Leak:</strong> ${to} got ${plural(event.leaked.length, "private value")} it may not see: ${kinds(event.leaked)}.`;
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
    return `<strong>Hidden:</strong> the checkpoint replaced ${plural(event.redacted.length, "value")} ${to} may not see with placeholders (${kinds(event.redacted)}), then let the text go.`;
  return `<strong>Passed:</strong> nothing in it that ${to} may not see, so it went on unchanged.`;
}

/** The step that brought a text to the checkpoint, when comparing the two tells the reader something. */
export function textToCompare(model, run, index) {
  const before = textBeforeCheckpoint(run, index);
  const event = run.events[index];
  const unchanged = event.kind === "ok" && !event.redacted.length && before?.payload === event.payload;
  return model.wording.onlyChanges && unchanged ? null : before;
}

/** The heading over a text shown alone: a text a guard stopped reached nobody. */
export const aloneHeading = (event) => (event.kind === "blocked" ? "The text the guard stopped" : "The text");

/**
 * The panel for one step: what happened in it, then the text before and
 * after the checkpoint, or the text as it moved.
 */
export function renderStepDetail(model, run, index) {
  const event = run.events[index];
  const before = textToCompare(model, run, index);
  return [
    `<p class="flow-row-what">${whatHappened(model, event)}</p>`,
    before
      ? comparison(model, event, before)
      : `<h5>${aloneHeading(event)}</h5>${payload(model, event.payload, stepValues(event))}`,
  ].join("");
}
