/**
 * The animated company diagram at the centre of the workflow player: every
 * place a run passes through is a node, placed by its kind inside or outside
 * the company, and every move of a text is an arrow between two nodes. This
 * file lays it out and draws it as SVG text, with every value from the
 * export escaped; player.js moves the message along the arrows.
 */
import { esc } from "./html.js";
import { zoneOf } from "./data.js";

/** The drawing's size, in SVG units; the page scales it to its width. */
export const viewBox = { width: 1000, height: 600 };
/** Every node is a box of this size, centred on its position. */
export const nodeSize = { width: 176, height: 58 };
/** The company's border: everything outside it is outside the company. */
const company = { x: 230, y: 16, width: 754, height: 568 };

/**
 * Where each kind of node goes: a fixed spot for one-of-a-kind systems, a
 * column for the kinds a run can have several of. The checkpoint sits under
 * the assistant, so every send visibly leaves through it.
 */
const fixedSpots = {
  assistant: { x: 530, y: 170 },
  detector: { x: 530, y: 420 },
  gateway: { x: 330, y: 170 },
  local_model: { x: 330, y: 470 },
};
const columns = {
  outside_party: { x: 115, y: 170, step: 110 },
  provider: { x: 115, y: 470, step: -110 },
  store: { x: 770, y: 66, step: 78 },
  staff: { x: 890, y: 340, step: 84 },
};
const columnOf = (kind) =>
  kind === "outside_party" || kind === "provider" || kind === "store" ? kind : "staff";

/** A short word above each node's name, so a visitor tells a person from a system at a glance. */
const kindWords = {
  assistant: "AI assistant",
  detector: "Checkpoint",
  gateway: "Mail",
  local_model: "Local model",
  store: "Documents",
  provider: "Outside the company",
  outside_party: "Outside the company",
  persona: "Person",
  human_review: "Reviewer",
  team: "Team",
};

/**
 * Places every node the run touches and lists every arrow it uses.
 * @param {object} model - the export, as readExport returns it.
 * @param {object} run - one run of the export.
 * @returns {{ nodes: object[], edges: object[] }} nodes with x and y, and edges
 *   with the steps that travel along each.
 */
export function layoutRun(model, run) {
  const kinds = new Map();
  const edges = new Map();
  for (const event of run.events) {
    for (const [id, kind] of [
      [event.from, event.from_kind],
      [event.to, event.to_kind],
    ]) {
      if (!kinds.has(id)) kinds.set(id, kind);
    }
    const key = `${event.from}>${event.to}`;
    if (!edges.has(key)) edges.set(key, { id: key, from: event.from, to: event.to, steps: [] });
    edges.get(key).steps.push(event.step);
  }
  const used = new Map();
  const nodes = [...kinds].map(([id, kind]) => {
    const spot = fixedSpots[kind];
    let position = spot;
    if (!spot) {
      const column = columns[columnOf(kind)];
      const slot = used.get(column) ?? 0;
      used.set(column, slot + 1);
      position = { x: column.x, y: column.y + slot * column.step };
    }
    return { id, kind, name: model.nodeName(id), zone: zoneOf(kind), ...position };
  });
  return { nodes, edges: [...edges.values()] };
}

/** The point where a line from a box's centre towards another point leaves the box. */
function boxExit(node, toward) {
  const dx = toward.x - node.x;
  const dy = toward.y - node.y;
  const scale = Math.min(
    nodeSize.width / 2 / Math.abs(dx || 1e-9),
    nodeSize.height / 2 / Math.abs(dy || 1e-9),
  );
  return { x: node.x + dx * Math.min(scale, 1), y: node.y + dy * Math.min(scale, 1) };
}

/**
 * The arrow's path: a gentle curve bent to the right of its direction, so the
 * two directions between the same nodes run side by side instead of on top.
 */
export function edgePath(from, to) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const bend = { x: ((to.y - from.y) / length) * -26, y: ((to.x - from.x) / length) * 26 };
  const middle = { x: (from.x + to.x) / 2 + bend.x, y: (from.y + to.y) / 2 + bend.y };
  const start = boxExit(from, middle);
  const end = boxExit(to, middle);
  const round = (value) => Math.round(value * 10) / 10;
  return `M${round(start.x)} ${round(start.y)} Q${round(middle.x)} ${round(middle.y)} ${round(end.x)} ${round(end.y)}`;
}

/** Splits a node's name over two lines at most, at a comma or a space near the middle. */
function nameLines(name) {
  if (name.length <= 24) return [name];
  const comma = name.indexOf(", ");
  if (comma > 0 && comma < 26) {
    const rest = name.slice(comma + 2);
    return [name.slice(0, comma + 1), rest.length > 26 ? `${rest.slice(0, 25)}…` : rest];
  }
  const space = name.lastIndexOf(" ", 24);
  const first = space > 0 ? name.slice(0, space) : name.slice(0, 24);
  const rest = name.slice(first.length).trim();
  return [first, rest.length > 26 ? `${rest.slice(0, 25)}…` : rest];
}

/**
 * Draws the diagram for one moment of the run: arrows already used are solid,
 * the current one is highlighted, and nodes that received a leak are marked.
 * @param {{ nodes: object[], edges: object[] }} layout - from layoutRun.
 * @param {object} run - the run being replayed.
 * @param {number} index - the current event, counted from 0.
 * @param {string} company - the company's name, written on its border.
 * @returns {string} an SVG element as text.
 */
export function renderDiagram(layout, run, index, companyName) {
  const event = run.events[index];
  const byId = new Map(layout.nodes.map((node) => [node.id, node]));
  const leakedTo = new Set(run.leaks.filter((leak) => leak.step <= event.step).map((leak) => leak.node_id));
  const edges = layout.edges.map((edge) => {
    const path = edgePath(byId.get(edge.from), byId.get(edge.to));
    const state = edge.steps.includes(event.step)
      ? "current"
      : edge.steps.some((step) => step < event.step)
        ? "used"
        : "later";
    const kinds = edge.steps.map((step) => run.events.find((item) => item.step === step).kind);
    const worst = ["leak", "blocked", "warn"].find((kind) => kinds.includes(kind)) ?? "ok";
    const label = `Arrow from ${byId.get(edge.from).name} to ${byId.get(edge.to).name}, steps ${edge.steps.join(", ")}`;
    return `<g class="flow-d-edge flow-d-edge-${state} flow-d-edge-${worst}" data-edge="${esc(edge.id)}" tabindex="0" role="button" aria-label="${esc(label)}"><path class="flow-d-edge-hit" d="${path}"/><path class="flow-d-edge-line" d="${path}" marker-end="url(#flow-arrow-${state})"/></g>`;
  });
  const nodes = layout.nodes.map((node) => {
    const role = node.id === event.from ? "sends" : node.id === event.to ? "receives" : "";
    const classes = [`flow-d-node`, `flow-d-node-${node.zone}`, `flow-d-kind-${node.kind}`];
    if (role) classes.push(`flow-d-node-${role}`);
    if (leakedTo.has(node.id)) classes.push("flow-d-node-leaked");
    const left = node.x - nodeSize.width / 2;
    const top = node.y - nodeSize.height / 2;
    const lines = nameLines(node.name);
    const text = lines
      .map((line, position) => `<tspan x="${node.x}" dy="${position === 0 ? 0 : 15}">${esc(line)}</tspan>`)
      .join("");
    const nameY = node.y + (lines.length === 1 ? 12 : 5);
    const label = `${node.name}${role ? `, ${role} at this step` : ""}${leakedTo.has(node.id) ? ", received a leak" : ""}`;
    return `<g class="${classes.join(" ")}" data-node="${esc(node.id)}" tabindex="0" role="button" aria-label="${esc(label)}"><title>${esc(node.name)}</title><rect x="${left}" y="${top}" width="${nodeSize.width}" height="${nodeSize.height}" rx="10"/><text class="flow-d-kind" x="${node.x}" y="${top + 15}">${esc(kindWords[node.kind] ?? node.kind)}</text><text class="flow-d-name" x="${node.x}" y="${nameY}">${text}</text></g>`;
  });
  const markers = ["current", "used", "later"]
    .map(
      (state) =>
        `<marker id="flow-arrow-${state}" class="flow-d-arrow-${state}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z"/></marker>`,
    )
    .join("");
  const border = `<rect class="flow-d-company" x="${company.x}" y="${company.y}" width="${company.width}" height="${company.height}" rx="18"/><text class="flow-d-zone" x="${company.x + 16}" y="${company.y + 26}">${esc(companyName)}: inside the company</text><text class="flow-d-zone" x="20" y="${company.y + 26}">Outside</text>`;
  return `<svg class="flow-diagram-svg" viewBox="0 0 ${viewBox.width} ${viewBox.height}" role="group" aria-label="Diagram of the company and the run's messages"><defs>${markers}</defs>${border}<g class="flow-d-edges">${edges.join("")}</g><g class="flow-d-nodes">${nodes.join("")}</g><g class="flow-d-message" data-message tabindex="0" role="button" aria-label="The message of step ${event.step}: ${esc(event.title)}"><rect x="-17" y="-12" width="34" height="24" rx="5"/><path d="M-12 -6 L0 3 L12 -6"/></g></svg>`;
}
