/**
 * The attack path viewer of the threat-model post. It reads the attack classes
 * table and the guard layers table already in the page; the visitor picks a
 * class and sees the five boundaries with the one where it enters marked, what
 * the attacker tries, and each guard on its path with its kind and its state,
 * in words and in shape. Without JavaScript the tables say the same.
 */
import { boundaries, esc, readClasses, readLayers, stateWords } from "./read-tables.js";

/** "a rule on whole collections" -> "A rule on whole collections", for a chip's title. */
const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * One guard of a class's path. A layer (L0 to L7) takes its name, kind and
 * boundary from the layers table, and keeps the part of it the cell names;
 * any other guard takes its name from the
 * class's own cell, and is a limit that holds whatever the text says.
 */
function readGuard({ id, status }, segment, layers) {
  const word = stateWords[status];
  const at = segment.indexOf(` ${word}`);
  // What the cell adds after the state word, such as "then every later guard".
  const after = at < 0 ? "" : segment.slice(at + word.length + 1).replace(/^[,\s]+/, "");
  const layer = layers.get(id);
  if (layer) {
    // What the cell says beyond the layer's id, such as "limits" in "L1 limits": one part of the layer.
    const before = (at < 0 ? segment : segment.slice(0, at)).trim();
    const part = before.startsWith(id) ? before.slice(id.length).trim() : "";
    return {
      id,
      title: part ? `${id} ${layer.name}: ${part}` : `${id} ${layer.name}`,
      kind: layer.kind,
      status,
      word,
      boundary: layer.boundary,
      after,
    };
  }
  const title = capitalise((at < 0 ? segment : segment.slice(0, at)).replace(/[,\s]+$/, ""));
  return { id, title, kind: "architectural", status, word, boundary: null, after };
}

/**
 * What the viewer shows for one class: where it enters, what the attacker
 * tries, the guards on its path, and the five boundaries with the entry marked
 * and the layers that stand on each.
 */
export function attackPath(classes, layers, classId) {
  const chosen = classes.find(({ id }) => id === classId);
  const segments = chosen.guardsText.split(" · ");
  const guards = chosen.guards.map((guard, index) => readGuard(guard, segments[index] ?? "", layers));
  return {
    id: chosen.id,
    name: chosen.name,
    enters: chosen.enters,
    tries: chosen.tries,
    hasTest: chosen.hasTest,
    guards,
    after: guards.map(({ after }) => after).filter(Boolean),
    boundaries: boundaries.map(({ number, name }) => ({
      number,
      name,
      entry: number === chosen.boundary,
      guards: guards.filter((guard) => guard.boundary === number).map(({ id }) => id),
    })),
  };
}

/** The five boundaries in a row (a column on a phone), the entry marked by a word, an arrow and a frame. */
const renderBoundaries = (path) =>
  `<ol class="tm-boundaries" aria-label="The five boundaries">${path.boundaries
    .map(
      ({ number, name, entry, guards }) =>
        `<li class="tm-boundary"${entry ? ` data-entry` : ""}>` +
        `<span class="tm-boundary-number" aria-hidden="true">${number}</span>` +
        `<span class="tm-boundary-name">${esc(name)}</span>` +
        (entry ? `<strong class="tm-entry">Enters here</strong>` : "") +
        (guards.length
          ? `<span class="tm-boundary-guards">Guards: ${guards.map(esc).join(", ")}</span>`
          : "") +
        `</li>`,
    )
    .join("")}</ol>`;

/** One guard as a chip: a shape for its kind, a fill for its state, and both in words. */
const renderChip = ({ title, kind, status, word }) =>
  `<li class="tm-chip" data-kind="${esc(kind)}" data-state="${esc(status)}">` +
  `<span class="tm-mark" aria-hidden="true"></span>` +
  `<span class="tm-chip-title">${esc(title)}</span>` +
  `<span class="tm-chip-meta">${esc(kind)} · ${esc(word)}</span></li>`;

/** Everything shown for the chosen class. */
export const renderPath = (path) =>
  `<h3 class="tm-result-title">${esc(path.id)} ${esc(path.name)}</h3>` +
  renderBoundaries(path) +
  `<dl class="tm-facts"><div><dt>Enters at</dt><dd>${esc(path.enters)}</dd></div>` +
  `<div><dt>What the attacker tries</dt><dd>${esc(path.tries)}</dd></div>` +
  `<div><dt>A test today</dt><dd>${path.hasTest ? "yes" : "none yet"}</dd></div></dl>` +
  `<p class="tm-subtitle">Guards on its path</p>` +
  `<ul class="tm-chips">${path.guards.map(renderChip).join("")}</ul>` +
  path.after.map((text) => `<p class="tm-after">${esc(capitalise(text))}</p>`).join("");

/** Puts the viewer in its empty container, above the classes table, and shows it. */
function mount(root, classes, layers) {
  root.innerHTML =
    `<p class="tm-hint">Look at how many guards on each path exist today, and how many are only planned.</p>` +
    `<fieldset class="tm-choices"><legend>Attack class</legend>${classes
      .map(
        ({ id, name }, index) =>
          `<label class="tm-choice"><input type="radio" name="tm-attack-class" value="${esc(id)}"` +
          `${index === 0 ? " checked" : ""} /><span>${esc(id)} ${esc(name)}</span></label>`,
      )
      .join("")}</fieldset>` +
    `<p class="tm-status tm-visually-hidden" aria-live="polite"></p><div class="tm-result"></div>`;
  const status = root.querySelector(".tm-status");
  const result = root.querySelector(".tm-result");
  const show = (classId) => {
    const path = attackPath(classes, layers, classId);
    result.innerHTML = renderPath(path);
    status.textContent = `${path.id} ${path.name}: enters at ${path.enters.toLowerCase()}.`;
  };
  root.addEventListener("change", (event) => show(event.target.value));
  show(classes[0].id);
  root.hidden = false;
}

// Runs only in a browser, so the tests can import the pure functions in Node.
if (typeof document !== "undefined") {
  const root = document.getElementById("v1-attack-path");
  const classesTable = document.getElementById("t-classes");
  const layersTable = document.getElementById("t-layers");
  if (root && classesTable && layersTable) {
    mount(root, readClasses(classesTable), readLayers(layersTable));
  }
}
