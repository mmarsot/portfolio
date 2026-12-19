/**
 * Helpers shared by the threat-model post's three viewers. The viewers own no
 * data: they read the tables already in the page (in the browser's DOM, or in
 * node-html-parser in the tests) and turn them into plain objects. Every
 * function here is pure, so the tests can check it against the real page.
 */

const escapes = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escapes text for HTML, so a word read from a table is shown, never run as markup. */
export const esc = (text) => String(text).replace(/[&<>"']/g, (character) => escapes[character]);

/** The state words of the post, the same everywhere: parsed status -> word on the page. */
export const stateWords = {
  exists: "exists",
  "partly-exists": "in part",
  "flow-engine-only": "in the scripted tests only",
  planned: "planned",
};

/** The five trust boundaries, named as in the post's list. */
export const boundaries = [
  { number: 1, name: "The question" },
  { number: 2, name: "Retrieved content" },
  { number: 3, name: "The hosted model" },
  { number: 4, name: "The outbox" },
  { number: 5, name: "The detection service" },
];

/** Text of an element as a reader sees it, with its white space folded. */
export const textOf = (element) => (element?.textContent ?? "").replace(/\s+/g, " ").trim();

/** The header and data cells of a table row, in reading order (DOM or node-html-parser). */
const cellsOf = (row) =>
  Array.from(row.childNodes).filter((node) => node.nodeType === 1 && /^T[HD]$/i.test(node.tagName));

/** The body rows of a table, in page order. */
export const bodyRows = (table) => Array.from(table.querySelectorAll("tbody tr"));

/** "L0 Access filter" -> "Access filter": the row header without its leading id. */
const withoutId = (text, id) => (text.startsWith(`${id} `) ? text.slice(id.length + 1) : text);

/**
 * Reads the guard layers table.
 * @returns {Map<string, {id: string, name: string, boundary: number, kind: string, status: string}>}
 */
export function readLayers(table) {
  const layers = new Map();
  for (const row of bodyRows(table)) {
    const id = row.getAttribute("data-layer");
    layers.set(id, {
      id,
      name: withoutId(textOf(cellsOf(row)[0]), id),
      boundary: Number(row.getAttribute("data-boundary")),
      kind: row.getAttribute("data-kind"),
      status: row.getAttribute("data-status"),
    });
  }
  return layers;
}

/**
 * Reads the attack classes table: each class with where it enters, what the
 * attacker tries, and its guards as written in the row's cell.
 */
export function readClasses(table) {
  return bodyRows(table).map((row) => {
    const id = row.getAttribute("data-class");
    const [header, enters, tries, guardsCell] = cellsOf(row);
    return {
      id,
      name: withoutId(textOf(header), id),
      boundary: Number(row.getAttribute("data-boundary")),
      enters: textOf(enters),
      tries: textOf(tries),
      hasTest: row.getAttribute("data-tests") === "yes",
      guardsText: textOf(guardsCell),
      guards: row
        .getAttribute("data-guards")
        .split(/\s+/)
        .filter(Boolean)
        .map((token) => {
          const [id, status] = token.split(":");
          return { id, status };
        }),
    };
  });
}

/** Reads the paired tests table: per pair, the counts without and with the guard, per writer of the draft. */
export function readPairs(table) {
  const headers = Array.from(table.querySelectorAll("thead th")).map(textOf);
  return bodyRows(table).map((row) => {
    const [header, guardCell, ...countCells] = cellsOf(row);
    const writers = [];
    for (const [index, cell] of countCells.entries()) {
      const model = cell.getAttribute("data-model");
      const guard = cell.getAttribute("data-guard");
      const text = textOf(cell);
      const count = /^\d+$/.test(text) ? Number(text) : null;
      let writer = writers.find((entry) => entry.model === model);
      if (!writer) {
        // The column title reads "Leaks without the guard: Scripted draft"; the viewer needs the writer.
        const label = headers[index + 2].split(": ").pop();
        writer = { model, label, off: null, on: null };
        writers.push(writer);
      }
      writer[guard] = count;
    }
    return {
      id: row.getAttribute("data-pair"),
      test: textOf(header),
      guard: textOf(guardCell),
      note: row.getAttribute("data-note"),
      hostedRun: row.getAttribute("data-run") === "hosted",
      writers,
    };
  });
}

/** Reads the coverage table: one entry per threat, keeping its row so a filter can hide it in place. */
export function readCoverage(table) {
  return bodyRows(table).map((row) => {
    const [listCell, threat, , stateCell] = cellsOf(row);
    return {
      row,
      list: row.getAttribute("data-list"),
      listName: textOf(listCell),
      threat: textOf(threat),
      classes: row.getAttribute("data-classes").split(/\s+/).filter(Boolean),
      state: row.getAttribute("data-state"),
      stateName: textOf(stateCell),
    };
  });
}
