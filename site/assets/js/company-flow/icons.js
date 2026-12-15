/**
 * Each kind of box in the workflow player's diagram has a type, shown by a
 * colour (set in company-flow-diagram.css) and by one of these small line
 * icons, so the type never rests on colour alone. Every icon is drawn in a
 * 16 by 16 square.
 */

/** People of the company share one type, and so do the AI models. */
const typeOfKind = {
  persona: "person",
  human_review: "person",
  team: "person",
  provider: "model",
  local_model: "model",
};

/** @returns {string} the type of a box kind, such as "person" for a reviewer. */
export const typeOf = (kind) => typeOfKind[kind] ?? kind;

const person = `<circle cx="8" cy="5" r="2.8"/><path d="M2.5 14.5C2.5 10.8 5 9.3 8 9.3s5.5 1.5 5.5 5.2"/>`;

const icons = {
  outside_party: `<circle cx="8" cy="8" r="6.5"/><ellipse cx="8" cy="8" rx="2.8" ry="6.5"/><path d="M1.5 8h13"/>`,
  gateway: `<rect x="1.5" y="3.5" width="13" height="9" rx="1.5"/><path d="M2 4.5 8 9l6-4.5"/>`,
  assistant: `<path d="M8 1.5 9.6 6.4 14.5 8 9.6 9.6 8 14.5 6.4 9.6 1.5 8 6.4 6.4Z"/>`,
  store: `<path d="M3.5 1.5H10l2.5 2.5v10.5h-9ZM10 1.5V4h2.5M5.5 7.5h5M5.5 10.5h5"/>`,
  detector: `<path d="M8 1.5 13.5 3.5V8c0 3.2-2.5 5.5-5.5 6.5C5 13.5 2.5 11.2 2.5 8V3.5ZM5.5 8l1.8 1.8 3.2-3.3"/>`,
  persona: person,
  human_review: person,
  team: `<circle cx="5.5" cy="5.5" r="2.3"/><circle cx="11" cy="6" r="2"/><path d="M1 14c0-3 2-4.5 4.5-4.5S10 11 10 14M10.5 9.6c2.4 0 4.5 1.3 4.5 4.4"/>`,
  provider: `<path d="M4.5 12.5H12a2.8 2.8 0 0 0-.4-5.6 4 4 0 0 0-7.6.7 2.5 2.5 0 0 0 .5 4.9Z"/>`,
  local_model: `<rect x="4" y="4" width="8" height="8" rx="1"/><path d="M6 1.5V4m4-2.5V4M6 12v2.5m4-2.5v2.5M1.5 6H4m-2.5 4H4m8-4h2.5M12 10h2.5"/>`,
  memory: `<ellipse cx="8" cy="3.8" rx="5.5" ry="2"/><path d="M2.5 3.8v8.4c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2V3.8M2.5 8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2"/>`,
};

/**
 * The icon of a kind of box, placed with its top-left corner at x and y.
 * @returns {string} an SVG group as text.
 */
export function iconAt(kind, x, y) {
  return `<g class="flow-d-icon" transform="translate(${x} ${y})" aria-hidden="true">${icons[kind] ?? ""}</g>`;
}
