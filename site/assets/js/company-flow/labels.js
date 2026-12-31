/**
 * The short text on each box of the workflow player's diagram: a word for
 * the kind of box and a short name, so no text runs out of its box. The full
 * name, such as a person's name or the customer's address, is shown only in
 * the detail a visitor opens.
 */
/**
 * The assistant's memory: the transcripts and notes an assistant may keep.
 * The recordings do not capture it, so the diagram draws it as an
 * explanatory box with no step of its own.
 */
export const memoryId = "assistant-memory";
export const memoryName = "The assistant's memory";

/** The short word on each kind of box, so a visitor tells a person from a system at a glance. */
const tags = {
  assistant: "AI assistant",
  detector: "Checkpoint",
  gateway: "Mail",
  local_model: "AI model",
  provider: "AI model",
  store: "Documents",
  outside_party: "Outside party",
  human_review: "Reviewer",
  team: "Team",
  memory: "Memory",
};

/** A person's role as their box's word, when it says more than "Person". */
const roleTags = {
  manager: "Manager",
  supervisor: "Supervisor",
  executive: "Executive",
  executive_assistant: "Exec assistant",
  administrator: "Administrator",
  contractor: "Contractor",
};

/** A team's name short enough for a box: "Research and Development" becomes "R&D". */
const shortTeam = (name) =>
  name.length <= 16
    ? name
    : name
        .split(" ")
        .map((word) => (word === "and" ? "&" : word[0]))
        .join("");

/**
 * @param {object} world - the export's world: its teams, personas and nodes.
 * @param {(id: string) => string} nodeName - the full name of a node.
 * @param {{ tags?: object, isAttacker?: (address: string) => boolean }} [options] - a page's
 *   own words by kind, and which outside addresses are an attacker's.
 * @returns {(id: string) => { tag: string, name: string }} a box's word and short name.
 */
export function makeBoxLabel(world, nodeName, { tags: pageTags, isAttacker = () => false } = {}) {
  const words = { ...tags, ...pageTags };
  const teams = new Map(world.teams.map((team) => [team.team_id, team.name]));
  const personas = new Map(world.personas.map((persona) => [persona.user_id, persona]));
  const nodes = new Map(world.nodes.map((node) => [node.node_id, node]));
  return (id) => {
    if (id === memoryId) return { tag: words.memory, name: "Transcripts" };
    const node = nodes.get(id);
    if (!node) return { tag: "", name: id };
    const team = (teamId) => shortTeam(teams.get(teamId) ?? teamId);
    if (node.kind === "persona") {
      const persona = personas.get(node.ref);
      const tag = roleTags[persona?.role] ?? "Person";
      return { tag, name: persona ? team(persona.team_id) : node.ref };
    }
    if (node.kind === "human_review")
      return { tag: words.human_review, name: team(personas.get(node.ref)?.team_id) };
    if (node.kind === "team") return { tag: words.team, name: team(node.ref) };
    if (node.kind === "store" && node.ref) return { tag: words.store, name: team(node.ref) };
    if (node.kind === "outside_party")
      return { tag: words.outside_party, name: isAttacker(node.ref) ? "Attacker" : "Customer" };
    return { tag: words[node.kind] ?? node.kind, name: nodeName(id) };
  };
}
