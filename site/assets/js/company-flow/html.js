/**
 * Small helpers shared by the workflow player's views, which build HTML as
 * text: escaping every value that comes from the export, plurals, and the
 * buttons that move the replay to a step.
 */

const escapes = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escapes text for HTML, so a value from the export is shown, never run as markup. */
export const esc = (text) => String(text).replace(/[&<>"']/g, (character) => escapes[character]);

/** "1 value", "3 values", "2 addresses". */
export const plural = (count, word) =>
  `${count} ${word}${count === 1 ? "" : word.endsWith("s") ? "es" : "s"}`;

/** "a, b and c", joining whole items, so a comma inside a name stays a comma. */
export const listOf = (items) =>
  items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : items[0];

/** A button that moves the replay to a step; player.js handles every [data-step] click. */
export const stepButton = (step) =>
  `<button type="button" class="flow-step-link" data-step="${step}">Step ${step}</button>`;
