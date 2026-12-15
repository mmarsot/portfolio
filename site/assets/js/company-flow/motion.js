/**
 * The workflow player's movement: the message travelling along its arrow on
 * the map, and the step line scrolling so the current step stays in view.
 * Both jump instead of gliding when the visitor asks for reduced motion.
 */

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Moves the message along a step's arrow, or puts it at the receiver.
 * @param {Element} diagram - the element holding the map.
 * @param {string} edgeId - the arrow, as "from>to".
 * @param {{ animate: boolean, milliseconds: number }} how - glide over this long, or jump.
 * @returns {() => void} cancels the glide.
 */
export function moveMessage(diagram, edgeId, { animate, milliseconds }) {
  const line = [...diagram.querySelectorAll("[data-edge]")]
    .find((edge) => edge.dataset.edge === edgeId)
    ?.querySelector(".flow-d-edge-line");
  const message = diagram.querySelector("[data-message]");
  if (!line || !message) return () => {};
  const length = line.getTotalLength();
  const placeAt = (share) => {
    const point = line.getPointAtLength(length * share);
    message.setAttribute("transform", `translate(${point.x} ${point.y})`);
  };
  if (!animate || reducedMotion()) {
    placeAt(1);
    return () => {};
  }
  let frame;
  const start = performance.now();
  const tick = (now) => {
    const share = Math.min((now - start) / milliseconds, 1);
    placeAt(share);
    if (share < 1) frame = requestAnimationFrame(tick);
  };
  placeAt(0);
  frame = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(frame);
}

/** Scrolls the step line, not the page, so the current step sits in its middle. */
export function revealCurrentStep(strip) {
  const current = strip.querySelector("[aria-current]");
  if (!current) return;
  const box = current.getBoundingClientRect();
  const frame = strip.getBoundingClientRect();
  const left = strip.scrollLeft + box.left - frame.left - frame.width / 2 + box.width / 2;
  strip.scrollTo({ left, behavior: reducedMotion() ? "auto" : "smooth" });
}
