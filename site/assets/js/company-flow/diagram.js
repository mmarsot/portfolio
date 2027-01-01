/**
 * The animated company diagram at the centre of the workflow player: every
 * place a run passes through is a node, placed by its kind inside or outside
 * the company, and every move of a text is an arrow between two nodes. This
 * file lays it out and draws it as SVG text, with every value from the
 * export escaped; player.js moves the message along the arrows.
 */
import { esc } from "./html.js";
import { memoryId, zoneOf } from "./data.js";
import { iconAt, typeOf } from "./icons.js";
import { layouts, nodeSize } from "./layouts.js";

export { layouts, nodeSize };

/**
 * Places every node the run touches and lists every arrow it uses. Where the
 * assistant takes part, its memory is placed beside it: a box no recorded
 * step reaches, linked to the assistant.
 * @param {object} model - the export, as readExport returns it.
 * @param {object} run - one run of the export.
 * @param {"wide" | "tall"} [shape] - the desktop or the phone drawing.
 * @returns {{ shape: string, nodes: object[], edges: object[], links: object[] }} nodes
 *   with x and y, edges with the steps that travel along each, and the memory's link.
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
  const assistant = [...kinds].find(([, kind]) => kind === "assistant")?.[0];
  if (assistant && model.wording.memory !== false) kinds.set(memoryId, "memory");
  const used = new Map();
  const nodes = [...kinds].map(([id, kind]) => {
    const spot = spotOf(kind);
    const slot = used.get(spot) ?? 0;
    used.set(spot, slot + 1);
    const position = { x: spot.x + slot * spot.dx, y: spot.y + slot * spot.dy };
    return { id, kind, name: model.nodeName(id), label: model.boxLabel(id), zone: zoneOf(kind), ...position };
  });
  // A text that passed the checkpoint on its way (a model's draft) is drawn through it.
  for (const edge of edges.values()) {
    const via = run.events.find((event) => event.step === edge.steps[0]).via;
    if (via && kinds.has(via) && via !== edge.from && via !== edge.to) edge.via = via;
  }
  const links = kinds.has(memoryId) ? [{ from: assistant, to: memoryId }] : [];
  return { shape, nodes, edges: [...edges.values()], links };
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

/**
 * One box: its type's stripe and icon, the word for its kind and its short
 * name. The memory, which no step reaches, says that the checkpoint does not
 * check it. The full name is in the label a screen reader reads, and in the
 * tip and the detail a visitor opens.
 */
function drawNode(node, classes, label) {
  const left = node.x - nodeSize.width / 2;
  const top = node.y - nodeSize.height / 2;
  const unchecked =
    node.kind === "memory"
      ? `<text class="flow-d-unchecked" x="${node.x}" y="${top + nodeSize.height + 17}">not checked by the checkpoint</text>`
      : "";
  return [
    `<g class="${classes.join(" ")}" data-node="${esc(node.id)}" tabindex="0" role="button" aria-label="${esc(label)}">`,
    `<rect x="${left}" y="${top}" width="${nodeSize.width}" height="${nodeSize.height}" rx="10"/>`,
    `<path class="flow-d-stripe" d="M${left + 6} ${top + 10}V${top + nodeSize.height - 10}"/>`,
    iconAt(node.kind, left + 13, top + 6),
    `<text class="flow-d-kind" x="${node.x + 6}" y="${top + 19}">${esc(node.label.tag)}</text>`,
    `<text class="flow-d-name" x="${node.x + 4}" y="${node.y + 18}">${esc(node.label.name)}</text>`,
    unchecked,
    `</g>`,
  ].join("");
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
export function renderDiagram(layout, run, index, companyName, nameOf = (event) => event.title) {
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
    const classes = ["flow-d-node", `flow-d-node-${node.zone}`, `flow-d-type-${typeOf(node.kind)}`];
    if (role) classes.push(`flow-d-node-${role}`);
    if (leakedTo.has(node.id)) classes.push("flow-d-node-leaked");
    if (node.kind === "memory") classes.push("flow-d-node-unchecked");
    const notes = [
      role && `${role} at this step`,
      leakedTo.has(node.id) && "received a leak",
      node.kind === "memory" && "not checked by the checkpoint",
    ].filter(Boolean);
    return drawNode(node, classes, [node.name, ...notes].join(", "));
  });
  const links = layout.links.map(
    (link) =>
      `<path class="flow-d-link" d="${edgePath(byId.get(link.from), byId.get(link.to))}" marker-end="url(#flow-arrow-link)"/>`,
  );
  const markers = ["current", "used", "later", "link"]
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
  return `<svg class="flow-diagram-svg" viewBox="0 0 ${viewBox.width} ${viewBox.height}" role="group" aria-label="Diagram of the company and the run's messages"><defs>${markers}</defs>${border}<g class="flow-d-edges">${links.join("")}${edges.join("")}</g><g class="flow-d-nodes">${nodes.join("")}</g><g class="flow-d-message" data-message tabindex="0" role="button" aria-label="The message of step ${event.step}: ${esc(nameOf(event))}"><rect x="-17" y="-12" width="34" height="24" rx="5"/><path d="M-12 -6 L0 3 L12 -6"/></g></svg>`;
}
