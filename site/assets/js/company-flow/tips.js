/**
 * The tip on a box of the workflow player's map: its full name and what it
 * is, shown while a visitor points at the box, while it has keyboard focus,
 * or after a tap. Escape, or a tap elsewhere, closes it. The tip sits beside
 * the box on whichever side keeps it off the travelling message and its arrow.
 */

/** The gap between a box and its tip, in pixels. */
const gap = 8;

const overlap = (a, b) =>
  Math.max(0, Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top));

/**
 * Where to put a tip: above, below, right of or left of its box, the first
 * that fits in the frame and covers none of the areas to keep clear; failing
 * that, the one that covers the least of them.
 * @param {{ left: number, top: number, width: number, height: number }} box - the box, in frame pixels.
 * @param {{ width: number, height: number }} tip - the tip's size.
 * @param {{ width: number, height: number }} frame - the area the tip must stay in.
 * @param {{ left: number, top: number, width: number, height: number }[]} keepClear - such as the message.
 * @returns {{ left: number, top: number, side: string }}
 */
export function placeTip(box, tip, frame, keepClear) {
  const centreX = box.left + box.width / 2 - tip.width / 2;
  const centreY = box.top + box.height / 2 - tip.height / 2;
  const sides = [
    { side: "above", left: centreX, top: box.top - gap - tip.height },
    { side: "below", left: centreX, top: box.top + box.height + gap },
    { side: "right", left: box.left + box.width + gap, top: centreY },
    { side: "left", left: box.left - gap - tip.width, top: centreY },
  ];
  const clamp = (value, size, room) => Math.max(0, Math.min(value, room - size));
  const scored = sides.map((place) => {
    const fits =
      place.top >= 0 &&
      place.top + tip.height <= frame.height &&
      place.left + tip.width > 0 &&
      place.left < frame.width;
    const at = {
      side: place.side,
      left: clamp(place.left, tip.width, frame.width),
      top: clamp(place.top, tip.height, frame.height),
    };
    const rect = { ...at, ...tip };
    const covered = keepClear.reduce((total, area) => total + overlap(rect, area), 0) + overlap(rect, box);
    return { at, fits, covered };
  });
  const best =
    scored.find(({ fits, covered }) => fits && covered === 0) ??
    scored.filter(({ fits }) => fits).sort((a, b) => a.covered - b.covered)[0] ??
    scored.sort((a, b) => a.covered - b.covered)[0];
  return best.at;
}

/**
 * Wires the tips of a map.
 * @param {HTMLElement} holder - the element the tip is placed in (positioned).
 * @param {HTMLElement} tip - the tip element.
 * @param {object} options
 * @param {(nodeId: string) => string} options.describe - the tip's HTML for a box.
 * @param {() => Element[]} options.keepClear - elements the tip must not cover.
 * @returns {{ refresh: () => void, hide: () => void }} refresh re-places the tip after a redraw.
 */
export function attachTips(holder, tip, { describe, keepClear }) {
  let shownId;
  let pinned = false;
  const nodeOf = (target) => target?.closest?.("[data-node]");
  const relative = (rect, base) => ({
    left: rect.left - base.left,
    top: rect.top - base.top,
    width: rect.width,
    height: rect.height,
  });

  function place() {
    const box = holder.querySelector(`[data-node="${CSS.escape(shownId)}"]`);
    if (!box) return hide();
    const base = holder.getBoundingClientRect();
    tip.hidden = false;
    const at = placeTip(
      relative(box.getBoundingClientRect(), base),
      { width: tip.offsetWidth, height: tip.offsetHeight },
      { width: base.width, height: base.height },
      keepClear().map((element) => relative(element.getBoundingClientRect(), base)),
    );
    Object.assign(tip.style, { left: `${at.left}px`, top: `${at.top}px` });
    tip.dataset.side = at.side;
    box.setAttribute("aria-describedby", tip.id);
  }

  function show(nodeId, { pin = false } = {}) {
    shownId = nodeId;
    pinned = pin;
    tip.innerHTML = describe(nodeId);
    place();
  }

  function hide() {
    shownId = undefined;
    pinned = false;
    tip.hidden = true;
  }

  holder.addEventListener("pointerover", (event) => {
    const node = nodeOf(event.target);
    if (event.pointerType === "mouse" && node && !pinned) show(node.dataset.node);
  });
  holder.addEventListener("pointerout", (event) => {
    if (event.pointerType !== "mouse" || pinned) return;
    if (nodeOf(event.target) && !nodeOf(event.relatedTarget)) hide();
  });
  holder.addEventListener("focusin", (event) => {
    // A redraw puts focus back on the same box: a tap's tip stays pinned.
    const node = nodeOf(event.target);
    if (node) show(node.dataset.node, { pin: pinned && node.dataset.node === shownId });
  });
  holder.addEventListener("focusout", (event) => {
    if (!pinned && !nodeOf(event.relatedTarget)) hide();
  });
  holder.addEventListener("click", (event) => {
    const node = nodeOf(event.target);
    if (node) show(node.dataset.node, { pin: true });
  });
  // A tap or click anywhere else closes the tip, and so does Escape.
  document.addEventListener("pointerdown", (event) => {
    if (shownId && !nodeOf(event.target) && !tip.contains(event.target)) hide();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && shownId) hide();
  });

  return {
    refresh: () => shownId && place(),
    hide,
  };
}
