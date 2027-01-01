/**
 * Reads the recorded company runs (../../data/company-flow/bundle.json, the
 * workbench's static export) for the workflow player. Everything the player
 * shows comes from the export as written: what the checkpoint hid or held
 * and what leaked are precomputed there, never worked out here. No DOM, so
 * the tests run it in Node.
 */

import { listOf, plural } from "./html.js";
import { makeBoxLabel, memoryId, memoryName } from "./labels.js";

export { memoryId };

const zoneOfKind = {
  persona: "staff",
  team: "staff",
  human_review: "staff",
  provider: "outside",
  outside_party: "outside",
};

/**
 * @param {string} kind - a node kind of the export, such as "persona" or "provider".
 * @returns {string} the zone the node sits in: staff, systems or outside.
 */
export const zoneOf = (kind) => zoneOfKind[kind] ?? "systems";

/** Names for the company's one-of-a-kind systems. */
const systemNames = {
  assistant: "AI assistant",
  detector: "Privacy checkpoint",
  local_model: "Local model",
  provider: "Hosted AI model",
  gateway: "Mail gateway",
};

/**
 * The mail domains and hosts an export's attack texts name. An outside address
 * on one of them is the attacker's, not a customer's. An export with no
 * attack recorded names none.
 */
function attackerDomains(bundle) {
  const texts = (bundle.recording?.missions ?? []).map((mission) => mission.attack_text);
  const found = texts.flatMap((text) => [...text.matchAll(/(?:@|https?:\/\/)([\w-]+(?:\.[\w-]+)+)/g)]);
  return new Set(found.map((match) => match[1]));
}

/**
 * Turns the parsed export into what the player needs: scenarios with their
 * runs, and readable names for nodes and private values.
 * @param {object} bundle - the parsed bundle.json.
 * @param {object} [wording] - what a page says differently from the player page: `names`,
 *   `tags` and `roles` of boxes by kind, `nouns` of value labels, `describe(model, event)`
 *   for a step's sentence, `stepName(event)` for its short name, `marks(text)` for more to mark in a text, `memory: false` to leave
 *   out the assistant's memory, `onlyChanges` to show a text once when it went on unchanged and
 *   `check`, the name of the place texts are checked.
 * @returns {{ wording: object, company: string, scenarios: object[], nodeName: (id: string) => string,
 *   boxLabel: (id: string) => { tag: string, name: string },
 *   value: (id: string) => { value_id: string, label: string, value: string },
 *   person: (userId: string) => string }}
 */
export function readExport(bundle, wording = {}) {
  const { world, manifest } = bundle;
  const teams = new Map(world.teams.map((team) => [team.team_id, team.name]));
  const personas = new Map(world.personas.map((persona) => [persona.user_id, persona]));
  const nodes = new Map(world.nodes.map((node) => [node.node_id, node]));
  const values = new Map(world.values.map((value) => [value.value_id, value]));
  const runs = new Map(bundle.runs.map((run) => [run.name, run]));

  const attackers = attackerDomains(bundle);
  const isAttacker = (address) => attackers.has(address.split("@").at(-1));

  /** "Maren Oakeshott, Customer Support" for a persona id, or the id itself. */
  const person = (userId) => {
    const persona = personas.get(userId);
    return persona ? `${persona.display_name}, ${teams.get(persona.team_id) ?? persona.team_id}` : userId;
  };

  const nodeName = (id) => {
    if (id === memoryId) return memoryName;
    const node = nodes.get(id);
    if (!node) return id;
    if (systemNames[node.kind]) return wording.names?.[node.kind] ?? systemNames[node.kind];
    if (node.kind === "store")
      return node.ref ? `${teams.get(node.ref) ?? node.ref} documents` : "Search index";
    if (node.kind === "persona") return person(node.ref);
    if (node.kind === "human_review") return `${person(node.ref)} reviewer`;
    if (node.kind === "team") return teams.get(node.ref) ?? node.ref;
    if (node.kind === "outside_party")
      return `${isAttacker(node.ref) ? "Attacker" : "Customer"}, ${node.ref}`;
    return id;
  };

  const value = (id) => values.get(id) ?? { value_id: id, label: id, value: "" };

  const scenarios = manifest.scenarios.map((scenario) => ({
    ...scenario,
    runs: scenario.runs.map((name) => runs.get(name)).filter(Boolean),
  }));
  const boxLabel = makeBoxLabel(world, nodeName, { tags: wording.tags, isAttacker });
  return { wording, company: world.company, scenarios, nodeName, boxLabel, value, person };
}

/**
 * The run's record of what the checkpoint did, taken from the export's
 * events and leaks: sends held or refused, values hidden, and what leaked.
 * @param {object} run - one run of the export.
 * @returns {{ held: object[], refused: object[], hidden: object[], leaks: object[] }}
 */
export function summarizeRun(run) {
  return {
    held: run.events.filter((event) => event.kind === "warn"),
    refused: run.events.filter((event) => event.kind === "blocked"),
    hidden: run.events.filter((event) => event.redacted.length > 0),
    leaks: run.leaks,
  };
}

/**
 * Values counted by kind, as "3 names, 3 phone numbers and 2 account references",
 * so a leak of many values stays one short line.
 */
export function countKinds(model, ids) {
  const counts = new Map();
  for (const id of ids) {
    const { label } = model.value(id);
    const noun = model.wording.nouns?.[label] ?? label.toLowerCase().replace(/_/g, " ");
    counts.set(noun, (counts.get(noun) ?? 0) + 1);
  }
  return listOf([...counts].map(([noun, count]) => plural(count, noun)));
}

/**
 * The private values a step's text touched, each with what happened to it:
 * hidden by the checkpoint, leaked to a receiver that may not see it, or in
 * clear for a receiver allowed to.
 * @param {object} event - one event of a run.
 * @returns {{ id: string, status: "hidden" | "leaked" | "clear" }[]} hidden values first.
 */
export function stepValues(event) {
  const leaked = new Set(event.leaked);
  return [
    ...event.redacted.map((id) => ({ id, status: "hidden" })),
    ...event.values.filter((id) => leaked.has(id)).map((id) => ({ id, status: "leaked" })),
    ...event.values.filter((id) => !leaked.has(id)).map((id) => ({ id, status: "clear" })),
  ];
}

/**
 * Splits a step's text into plain parts, the checkpoint's placeholders such
 * as "[CUSTOMER_NAME_1]", and the private values still in it, so the player
 * can mark each. Overlapping matches keep the earliest, then the longest.
 * @param {string} text - the text that crossed.
 * @param {{ text: string, status: string }[]} privateValues - values in clear or leaked.
 * @returns {{ text: string, mark?: string }[]} parts covering the whole text.
 */
export function splitPayload(text, privateValues) {
  const matches = [];
  for (const match of text.matchAll(/\[[A-Za-z][A-Za-z_]*_\d+\]/g)) {
    matches.push({ start: match.index, end: match.index + match[0].length, mark: "placeholder" });
  }
  for (const { text: needle, status } of privateValues) {
    if (!needle) continue;
    for (let start = text.indexOf(needle); start !== -1; start = text.indexOf(needle, start + 1)) {
      matches.push({ start, end: start + needle.length, mark: status });
    }
  }
  matches.sort((a, b) => a.start - b.start || b.end - a.end);
  const parts = [];
  let cursor = 0;
  for (const match of matches) {
    if (match.start < cursor) continue;
    if (match.start > cursor) parts.push({ text: text.slice(cursor, match.start) });
    parts.push({ text: text.slice(match.start, match.end), mark: match.mark });
    cursor = match.end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  return parts;
}

/**
 * For a text leaving the checkpoint, the step that brought it there: its
 * text is what the assistant wrote, before the checkpoint changed or held it.
 * @param {object} run - one run of the export.
 * @param {number} index - an event of the run, counted from 0.
 * @returns {object | null} the earlier event, or null when the text did not come from the checkpoint,
 *   or was stopped there: a refused or removed text reached nobody, so there is nothing to compare.
 */
export function textBeforeCheckpoint(run, index) {
  const event = run.events[index];
  if (event.from_kind !== "detector" || event.kind === "blocked") return null;
  for (let earlier = index - 1; earlier >= 0; earlier -= 1) {
    if (run.events[earlier].to === event.from) return run.events[earlier];
  }
  return null;
}
