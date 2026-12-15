/**
 * The workflow player's controls: the step line and the map, which keep
 * keyboard focus where it was when they are redrawn, the step buttons, which
 * turn off at either end of a run, and the keys that drive them.
 */
import { revealCurrentStep } from "./motion.js";

/** Redraws the step line; a visitor moving along it with the keyboard stays on the current step. */
export function drawStrip(strip, html) {
  const hadFocus = strip.contains(document.activeElement);
  strip.innerHTML = html;
  if (hadFocus) strip.querySelector("[aria-current]")?.focus({ preventScroll: true });
  revealCurrentStep(strip);
}

/**
 * Turns off First and Back on the first step, and Next and Last on the last.
 * A button turned off under the keyboard would drop focus to the page, so
 * focus moves to Play, which is always usable.
 */
export function setStepButtons(root, { atStart, atEnd }) {
  for (const button of root.querySelectorAll("[data-action='first'], [data-action='back']"))
    button.disabled = atStart;
  for (const button of root.querySelectorAll("[data-action='next'], [data-action='last']"))
    button.disabled = atEnd;
  if (document.activeElement?.disabled) root.querySelector("[data-action='play']").focus();
}

/** Redraws the map, keeping keyboard focus on the box or arrow that had it. */
export function redrawKeepingFocus(diagram, html) {
  const focused = document.activeElement?.closest?.("[data-node], [data-edge]");
  const [key, id] = focused?.dataset.node ? ["node", focused.dataset.node] : ["edge", focused?.dataset.edge];
  diagram.innerHTML = html;
  if (id) diagram.querySelector(`[data-${key}="${CSS.escape(id)}"]`)?.focus();
}

/** Runs a handler for the listed keys on an element, instead of their default action. */
export function onKeys(element, keys, handler) {
  element.addEventListener("keydown", (event) => {
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    handler(event);
  });
}
