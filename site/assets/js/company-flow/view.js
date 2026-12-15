/**
 * The workflow player's secondary views, as HTML text: the line announced at
 * each step, the list of steps and the run's record of what the checkpoint
 * did. The diagram is in diagram.js and the inspector in inspect.js.
 */
import { esc, plural, stepButton } from "./html.js";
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

/** Moves the step list's current mark and keeps it in view inside the list. */
export function markCurrentStep(list, step) {
  for (const button of list.querySelectorAll("[aria-current]")) button.removeAttribute("aria-current");
  const current = list.querySelector(`[data-step="${step}"]`);
  current.setAttribute("aria-current", "step");
  const top = current.offsetTop;
  if (top < list.scrollTop || top + current.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = top - list.clientHeight / 3;
  }
}
