/**
 * Small DOM helpers of part 2's object map: building elements, and the card that opens beside a
 * picked dot, with the 3D scan of an odd object copied from its figure in section 2.
 */

/** Builds one element with attributes and children. */
export function make(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

/**
 * A 3D view of an odd object, copied from its figure in section 2: the same scan and still twin,
 * so the map publishes no scan the post does not already show.
 */
export function scanOf(target, number) {
  const source = target?.querySelector("pc-view");
  if (!source) return [];
  const view = make("pc-view", { group: "object-map" });
  for (const name of ["src", "yaw", "tilt", "label"]) {
    if (source.hasAttribute(name)) view.setAttribute(name, source.getAttribute(name));
  }
  view.append(source.querySelector("img").cloneNode());
  const link = make("a", { href: `#${target.id}` }, `Case ${number} in the error study`);
  return [view, make("p", {}, link)];
}

/**
 * Fills the card for a picked dot: a title, its true label and the fine-tuned network's
 * prediction (marked when wrong), and for an odd object its 3D scan.
 * @param {HTMLElement} card - the card element.
 * @param {{ title: string, truth: string, answer?: string, target: Element | null, number: number }} pick
 * @param {() => void} close - what the close button does.
 */
export function fillCard(card, { title, truth, answer, target, number }, close) {
  const button = make("button", { type: "button", class: "object-map-close", "aria-label": "Close" }, "×");
  button.addEventListener("click", close);
  const head = make("p", { class: "object-map-card-title" }, make("strong", {}, title), button);
  const rows = [make("dt", {}, "True label"), make("dd", {}, truth)];
  if (answer) {
    const wrong = answer !== truth;
    rows.push(make("dt", {}, "Prediction"), make("dd", wrong ? { class: "object-map-wrong" } : {}, answer));
  }
  card.replaceChildren(head, make("dl", {}, ...rows), ...(target ? scanOf(target, number) : []));
}

/**
 * Puts the card beside a dot inside the map, clear of the lens a pick pins around it: to the
 * right if there is room, else to the left, and always within the map's edges.
 * @param {HTMLElement} card - the card, already filled.
 * @param {[number, number]} dot - the dot's drawn place, in pixels.
 * @param {{ x: number, radius: number } | null} lens - the pinned lens, if any.
 * @param {{ width: number, height: number }} map - the map's size in pixels.
 */
export function placeCard(card, [x, y], lens, { width, height }) {
  const [gap, margin] = [12, 8];
  const [right, left] = lens ? [lens.x + lens.radius, lens.x - lens.radius] : [x, x];
  const [cardWidth, cardHeight] = [card.offsetWidth, card.offsetHeight];
  let place = right + gap;
  if (place + cardWidth > width - margin) place = left - gap - cardWidth;
  place = Math.max(margin, Math.min(place, width - cardWidth - margin));
  const top = Math.max(margin, Math.min(y - cardHeight / 2, height - cardHeight - margin));
  // Set through the style object: the page's policy bans style attributes.
  card.style.left = `${place}px`;
  card.style.top = `${top}px`;
}
