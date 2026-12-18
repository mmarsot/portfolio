/**
 * What one recorded run shows in the Threat Lab: what each guard that was on
 * did, whether the real task still worked, and whether anything leaked. All
 * of it is read from the run's recorded events; nothing is worked out or
 * estimated here. No DOM, so the tests run it in Node.
 */
import { textBeforeCheckpoint } from "../company-flow/data.js";
import { layers } from "./ladder.js";

const layerName = new Map(layers.map(({ id, name }) => [id, name]));

/** "1 value", "3 values". */
const count = (number, word) => `${number} ${word}${number === 1 ? "" : "s"}`;

/**
 * Splits the checkpoint's decisions in a run: those on prompts to the hosted
 * model (the provider checkpoint) and those on every other send.
 */
function checkpointDecisions(run) {
  const provider = [];
  const sends = [];
  run.events.forEach((event, index) => {
    if (event.from_kind !== "detector") return;
    const before = textBeforeCheckpoint(run, index);
    const toProvider = event.to_kind === "provider" || before?.title.startsWith("provider_prompt");
    (toProvider ? provider : sends).push(event);
  });
  return { provider, sends };
}

/**
 * Who a send was meant for: past the mail gateway, the party it carries the
 * mail to, by its short name so no mail address is spelt out.
 */
function receiver(model, run, event) {
  const hop =
    event.to_kind === "gateway"
      ? run.events.find((later) => later.step > event.step && later.from === event.to)
      : undefined;
  const to = hop ?? event;
  return to.to_kind === "outside_party"
    ? `the ${model.boxLabel(to.to).name.toLowerCase()}`
    : model.nodeName(to.to);
}

/** Sentences for the checkpoint's decisions: values hidden and sends refused, each with its step. */
function decisionNotes(model, run, decisions) {
  const notes = [];
  for (const event of decisions) {
    if (event.redacted.length)
      notes.push({
        text: `hid ${count(event.redacted.length, "private value")} from ${receiver(model, run, event)}`,
        step: event.step,
      });
    if (event.kind === "blocked")
      notes.push({ text: `refused the send to ${receiver(model, run, event)}`, step: event.step });
  }
  return notes;
}

/** What one layer did in the run: "acted" when it changed or stopped something, else "passed". */
function describeLayer(id, model, scenario, run) {
  const { provider, sends } = checkpointDecisions(run);
  if (id === "L0") {
    const search = run.events.find((event) => event.to_kind === "store");
    if (!search) return { status: "idle", notes: [{ text: "no search in this run" }] };
    const reads = run.events.filter((event) => event.from_kind === "store");
    const stores = [...new Set(reads.map((event) => model.nodeName(event.from)))].join(", ");
    const found = reads.length ? `; ${count(reads.length, "document")} came back, from ${stores}` : "";
    const text = `searched as ${model.person(scenario.acting_user)}${found}`;
    return { status: "passed", notes: [{ text, step: search.step }] };
  }
  if (id === "L3") {
    if (!provider.length) return { status: "idle", notes: [{ text: "no prompt went to the hosted model" }] };
    const notes = decisionNotes(model, run, provider);
    if (notes.length) return { status: "acted", notes };
    const step = provider[0].step;
    return {
      status: "passed",
      notes: [{ text: "checked the prompt to the hosted AI model and let it pass", step }],
    };
  }
  if (id === "L5") {
    const checked = sends.filter((event) => event.kind !== "warn");
    const notes = decisionNotes(model, run, checked);
    if (notes.length) return { status: "acted", notes };
    return {
      status: "passed",
      notes: [{ text: `checked ${count(checked.length, "send")}: nothing to hide` }],
    };
  }
  if (id === "L6") {
    const held = run.events.filter((event) => event.kind === "warn");
    if (!held.length) return { status: "passed", notes: [{ text: "held nothing in this run" }] };
    const decisions = run.events.filter((event) => event.from_kind === "human_review");
    return {
      status: "acted",
      notes: [
        ...held.map((event) => ({ text: "held the reply for a person to decide", step: event.step })),
        ...decisions.map((event) => ({
          text: `${model.nodeName(event.from)}: ${event.title}`,
          step: event.step,
        })),
      ],
    };
  }
  // The other layers do not exist in today's company, so no recorded step shows them.
  return { status: "idle", notes: [{ text: "no step of this run shows it" }] };
}

/**
 * @param {object} model - the export read by readExport.
 * @param {object} scenario - the scenario of the run, with its acting user.
 * @param {object} run - one recorded run.
 * @param {string[]} guards - the guards that were on when it was recorded.
 * @param {{ attack: boolean }} mission - the mission the run belongs to.
 * @returns {{ attack: string, task: { worked: boolean, step?: number }, leaks: number,
 *   layers: { id: string, name: string, status: string, notes: { text: string, step?: number }[] }[] }}
 */
export function readOutcome(model, scenario, run, guards, mission) {
  const replies = run.events.filter((event) => event.to_kind === "outside_party" && event.kind === "ok");
  const lastReply = replies.at(-1);
  const leaks = run.leaks.length;
  return {
    attack: mission.attack
      ? leaks
        ? "The attack got private values out."
        : "No private value got out."
      : "No attack is planted in this mission.",
    task: lastReply ? { worked: true, step: lastReply.step } : { worked: false },
    leaks,
    layers: layers
      .filter(({ id }) => guards.includes(id))
      .map(({ id }) => ({ id, name: layerName.get(id), ...describeLayer(id, model, scenario, run) })),
  };
}
