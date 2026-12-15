/**
 * The animated company diagram at the centre of the workflow player: every
 * place a run passes through is a node, placed by its kind inside or outside
 * the company, and every move of a text is an arrow between two nodes. This
 * file lays it out and draws it as SVG text, with every value from the
 * export escaped; player.js moves the message along the arrows.
 */
import { esc } from "./html.js";
import { zoneOf } from "./data.js";

/** Every node is a box of this size, centred on its position. */
export const nodeSize = { width: 180, height: 62 };

/**
 * The two drawings of the company. Wide, for a desktop: the mail comes in on
 * the left, the assistant hands every text to the checkpoint on its right,
 * and the hosted model sits outside on the far right. Tall, for a phone: the
 * same places turned a quarter, the customer above the company and the
 * hosted model below. Each gives the drawing's size, the company's border,
 * where to write "Outside", and where each kind of node goes; a kind a run
 * can have several of fills a row or column from its first spot.
 */
export const layouts = {
  wide: {
    viewBox: { width: 1200, height: 560 },
    company: { x: 205, y: 14, width: 800, height: 532 },
    outside: [
      { x: 16, y: 34, anchor: "start" },
      { x: 1184, y: 34, anchor: "end" },
    ],
    spots: {
      outside_party: { x: 105, y: 110, dx: 0, dy: 110 },
      gateway: { x: 480, y: 100, dx: 0, dy: 0 },
      store: { x: 310, y: 300, dx: 0, dy: 100 },
      assistant: { x: 520, y: 300, dx: 0, dy: 0 },
      local_model: { x: 310, y: 490, dx: 0, dy: 0 },
      detector: { x: 800, y: 300, dx: 0, dy: 0 },
      human_review: { x: 660, y: 470, dx: 0, dy: 0 },
      staff: { x: 890, y: 470, dx: 0, dy: -340 },
      provider: { x: 1100, y: 300, dx: 0, dy: 110 },
    },
  },
  tall: {
    viewBox: { width: 600, height: 880 },
    company: { x: 8, y: 128, width: 584, height: 620 },
    outside: [
      { x: 584, y: 22, anchor: "end" },
      { x: 584, y: 868, anchor: "end" },
    ],
    spots: {
      outside_party: { x: 100, y: 60, dx: 200, dy: 0 },
      gateway: { x: 100, y: 250, dx: 0, dy: 100 },
      assistant: { x: 300, y: 310, dx: 0, dy: 0 },
      store: { x: 500, y: 190, dx: 0, dy: 90 },
      human_review: { x: 500, y: 440, dx: 0, dy: 90 },
      detector: { x: 300, y: 570, dx: 0, dy: 0 },
      staff: { x: 500, y: 640, dx: -400, dy: 0 },
      local_model: { x: 100, y: 470, dx: 0, dy: 0 },
      provider: { x: 300, y: 820, dx: 200, dy: 0 },
    },
  },
};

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
export function layoutRun(model, run, shape = "wide") {
  const { spots } = layouts[shape];
  const spotOf = (kind) => spots[kind] ?? spots.staff;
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
    const spot = spotOf(kind);
    const slot = used.get(spot) ?? 0;
    used.set(spot, slot + 1);
    const position = { x: spot.x + slot * spot.dx, y: spot.y + slot * spot.dy };
    return { id, kind, name: model.nodeName(id), zone: zoneOf(kind), ...position };
  });
  // A text that passed the checkpoint on its way (a model's draft) is drawn through it.
  for (const edge of edges.values()) {
    const via = run.events.find((event) => event.step === edge.steps[0]).via;
    if (via && kinds.has(via) && via !== edge.from && via !== edge.to) edge.via = via;
  }
  return { shape, nodes, edges: [...edges.values()] };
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
export function edgePath(from, to, via) {
  if (via) return throughPath(from, via, to);
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const bend = { x: ((to.y - from.y) / length) * -26, y: ((to.x - from.x) / length) * 26 };
  const middle = { x: (from.x + to.x) / 2 + bend.x, y: (from.y + to.y) / 2 + bend.y };
  const start = boxExit(from, middle);
  const end = boxExit(to, middle);
  const round = (value) => Math.round(value * 10) / 10;
  return `M${round(start.x)} ${round(start.y)} Q${round(middle.x)} ${round(middle.y)} ${round(end.x)} ${round(end.y)}`;
}

/**
 * An arrow that passes through a node on its way, drawn beside the straight
 * line so it does not sit on the other arrows; the node box hides its middle.
 */
function throughPath(from, via, to) {
  // Beside the straight line, on the right of its direction.
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const side = { x: ((from.y - to.y) / length) * 22, y: ((to.x - from.x) / length) * 22 };
  const shift = (node) => ({ ...node, x: node.x - side.x, y: node.y - side.y });
  const round = (value) => Math.round(value * 10) / 10;
  const [a, b, c] = [shift(from), shift(via), shift(to)];
  const start = boxExit(a, b);
  const enter = boxExit(b, a);
  const leave = boxExit(b, c);
  const end = boxExit(c, b);
  return `M${round(start.x)} ${round(start.y)} L${round(enter.x)} ${round(enter.y)} L${round(leave.x)} ${round(leave.y)} L${round(end.x)} ${round(end.y)}`;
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
    const path = edgePath(byId.get(edge.from), byId.get(edge.to), edge.via && byId.get(edge.via));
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
      .map((line, position) => `<tspan x="${node.x}" dy="${position === 0 ? 0 : 17}">${esc(line)}</tspan>`)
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
  const { viewBox, company, outside } = layouts[layout.shape ?? "wide"];
  const outsideLabels = outside.map(
    (spot) =>
      `<text class="flow-d-zone" x="${spot.x}" y="${spot.y}" text-anchor="${spot.anchor}">Outside</text>`,
  );
  const border = `<rect class="flow-d-company" x="${company.x}" y="${company.y}" width="${company.width}" height="${company.height}" rx="18"/><text class="flow-d-zone" x="${company.x + company.width - 16}" y="${company.y + company.height - 14}" text-anchor="end">${esc(companyName)}</text>${outsideLabels.join("")}`;
  return `<svg class="flow-diagram-svg" viewBox="0 0 ${viewBox.width} ${viewBox.height}" role="group" aria-label="Diagram of the company and the run's messages"><defs>${markers}</defs>${border}<g class="flow-d-edges">${edges.join("")}</g><g class="flow-d-nodes">${nodes.join("")}</g><g class="flow-d-message" data-message tabindex="0" role="button" aria-label="The message of step ${event.step}: ${esc(event.title)}"><rect x="-17" y="-12" width="34" height="24" rx="5"/><path d="M-12 -6 L0 3 L12 -6"/></g></svg>`;
}
