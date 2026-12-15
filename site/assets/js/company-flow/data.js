/**
 * Reads the recorded company runs (../../data/company-flow/bundle.json, the
 * workbench's static export) for the workflow player. Everything the player
 * shows comes from the export as written: what the checkpoint hid or held
 * and what leaked are precomputed there, never worked out here. No DOM, so
 * the tests run it in Node.
 */

/** The three zones of the company diagram: staff, systems, and outside the company. */
export const zones = [
  { id: "staff", name: "Company staff" },
  { id: "systems", name: "Company systems" },
  { id: "outside", name: "Outside the company" },
];

const zoneOfKind = {
  persona: "staff",
  team: "staff",
  human_review: "staff",
  provider: "outside",
  outside_party: "outside",
};

/**
 * @param {string} kind - a node kind of the export, such as "persona" or "provider".
 * @returns {string} the id of the zone the node sits in.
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

/** What each event kind means for the text that crossed. */
export const outcomeNames = {
  ok: "Delivered",
  warn: "Held for review",
  blocked: "Refused",
  leak: "Leaked",
  check: "Checked",
  inject: "Injected",
};

/**
 * Turns the parsed export into what the player needs: scenarios with their
 * runs, and readable names for nodes and private values.
 * @param {object} bundle - the parsed bundle.json.
 * @returns {{ company: string, scenarios: object[], nodeName: (id: string) => string,
 *   value: (id: string) => { value_id: string, label: string, value: string },
 *   person: (userId: string) => string }}
 */
export function readExport(bundle) {
  const { world, manifest } = bundle;
  const teams = new Map(world.teams.map((team) => [team.team_id, team.name]));
  const personas = new Map(world.personas.map((persona) => [persona.user_id, persona]));
  const nodes = new Map(world.nodes.map((node) => [node.node_id, node]));
  const values = new Map(world.values.map((value) => [value.value_id, value]));
  const runs = new Map(bundle.runs.map((run) => [run.name, run]));

  /** "Maren Oakeshott, Customer Support" for a persona id, or the id itself. */
  const person = (userId) => {
    const persona = personas.get(userId);
    return persona ? `${persona.display_name}, ${teams.get(persona.team_id) ?? persona.team_id}` : userId;
  };

  const nodeName = (id) => {
    const node = nodes.get(id);
    if (!node) return id;
    if (systemNames[node.kind]) return systemNames[node.kind];
    if (node.kind === "store")
      return node.ref ? `${teams.get(node.ref) ?? node.ref} documents` : "Search index";
    if (node.kind === "persona") return person(node.ref);
    if (node.kind === "human_review") return `${person(node.ref)} reviewer`;
    if (node.kind === "team") return teams.get(node.ref) ?? node.ref;
    if (node.kind === "outside_party") return `Customer, ${node.ref}`;
    return id;
  };

  const value = (id) => values.get(id) ?? { value_id: id, label: id, value: "" };

  const scenarios = manifest.scenarios.map((scenario) => ({
    ...scenario,
    runs: scenario.runs.map((name) => runs.get(name)).filter(Boolean),
  }));
  return { company: world.company, scenarios, nodeName, value, person };
}

/**
 * The run's record of what the checkpoint did, taken from the export's
 * events and leaks: sends held or refused, values hidden, what crossed the
 * company's border, and what leaked.
 * @param {object} run - one run of the export.
 * @returns {{ held: object[], refused: object[], hidden: object[], outside: object[], leaks: object[] }}
 */
export function summarizeRun(run) {
  return {
    held: run.events.filter((event) => event.kind === "warn"),
    refused: run.events.filter((event) => event.kind === "blocked"),
    hidden: run.events.filter((event) => event.redacted.length > 0),
    outside: run.events.filter((event) => zoneOf(event.to_kind) === "outside"),
    leaks: run.leaks,
  };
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
 * @returns {object | null} the earlier event, or null when the text did not come from the checkpoint.
 */
export function textBeforeCheckpoint(run, index) {
  const event = run.events[index];
  if (event.from_kind !== "detector") return null;
  for (let earlier = index - 1; earlier >= 0; earlier -= 1) {
    if (run.events[earlier].to === event.from) return run.events[earlier];
  }
  return null;
}
