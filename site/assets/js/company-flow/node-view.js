/**
 * What the workflow player shows for a box a visitor picks on the map: what
 * it is, its part in the current step, and what has reached it so far. The
 * assistant's memory, which the recordings do not capture, gets an
 * explanation instead of steps.
 */
import { esc, plural, stepButton } from "./html.js";
import { memoryId, stepValues, textBeforeCheckpoint } from "./data.js";
import { comparison, payload, valueText, whatHappened } from "./inspect.js";

/** What each kind of node is, in one line. */
const roles = {
  memory:
    "Transcripts and notes an assistant may keep of its conversations, to pick a task up later. Not checked by the checkpoint.",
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

/** The kind of a node, from the steps that reach or leave it. */
const kindIn = (run, nodeId) =>
  nodeId === memoryId
    ? "memory"
    : (run.events.find((item) => item.to === nodeId)?.to_kind ??
      run.events.find((item) => item.from === nodeId)?.from_kind);

/**
 * The tip shown when a visitor points at, focuses or taps a box: its full
 * name and what it is, in one line.
 */
export function renderNodeTip(model, run, nodeId) {
  const role = roles[kindIn(run, nodeId)] ?? "";
  return `<strong>${esc(model.nodeName(nodeId))}</strong> ${esc(role)}`;
}

/**
 * The memory's detail. The recordings show what the assistant read and sent,
 * not what it kept, so this explains the risk instead of showing steps.
 */
function renderMemory(model, run, index) {
  const read = run.events
    .slice(0, index + 1)
    .filter((item) => item.to_kind === "assistant" && item.values.length);
  const values = [...new Set(read.flatMap((item) => item.values))];
  // Counted by kind, as "12 customer names, 8 emails", so a long run stays readable.
  const kinds = new Map();
  for (const id of values) {
    const label = model.value(id).label.toLowerCase().replace(/_/g, " ");
    kinds.set(label, (kinds.get(label) ?? 0) + 1);
  }
  const counts = [...kinds].map(([label, count]) => plural(count, esc(label))).join(", ");
  const reached = values.length
    ? `<p>By this step, the assistant has read ${plural(values.length, "private value")}: ${counts}. A transcript of its work could hold any of them.</p>`
    : `<p>By this step, no private value has reached the assistant yet.</p>`;
  return [
    `<h4 tabindex="-1">${esc(model.nodeName(memoryId))}</h4>`,
    `<p class="muted">${esc(roles.memory)}</p>`,
    `<p><strong>Not checked by the checkpoint.</strong> The checkpoint checks the texts that pass between the assistant and others. What the assistant writes into its own memory does not pass it, so private data can land there unchecked.</p>`,
    reached,
    `<p class="muted">The recordings do not capture what this assistant stores, so no step of the replay reaches this box.</p>`,
  ].join("");
}

/**
 * What is going on at one node at one step: its part in the step, if any,
 * then what it has received so far and what the checkpoint kept from it.
 */
export function renderNodeAtStep(model, run, nodeId, index) {
  if (nodeId === memoryId) return renderMemory(model, run, index);
  const event = run.events[index];
  const name = esc(model.nodeName(nodeId));
  const kind = kindIn(run, nodeId);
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
  const leaks = run.leaks.filter((leak) => leak.node_id === nodeId && leak.step <= event.step);
  const held = sofar.filter((item) => item.kind === "warn" && (item.from === nodeId || item.to === nodeId));
  const facts = [
    `${plural(received.length, "text")} received, ${plural(sofar.filter((item) => item.from === nodeId).length, "text")} sent so far.`,
    hidden.length
      ? `The checkpoint has kept ${plural(hidden.length, "private value")} from it: ${hidden.map((id) => valueText(model, id)).join(", ")}.`
      : "",
    leaks.length
      ? `<strong>Leaked to it:</strong> ${leaks.map((leak) => `${stepButton(leak.step)} ${valueText(model, leak.value_id)}`).join(", ")}.`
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
