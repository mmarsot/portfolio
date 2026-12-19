/**
 * Mouse, touch, wheel and keyboard input for one viewer's stage.
 *
 * The post is long and is read by scrolling, so no gesture that scrolls the
 * page is ever taken: the stage has `touch-action: pan-y` (pc-view.css), so a
 * vertical finger swipe scrolls the page and a sideways one turns the object;
 * a two-finger pinch zooms. Tilt needs a mouse drag or the up and down arrow
 * keys. A plain mouse wheel scrolls the page; only ctrl+wheel (also a trackpad
 * pinch) zooms.
 */

export const KEY_STEPS = { yaw: 10, tilt: 8, zoom: 1.2 };
const DEGREES_PER_PIXEL = { yaw: 0.5, tilt: 0.4 };

/**
 * The camera change a key press asks for, if any.
 * @param {string} key - KeyboardEvent.key.
 * @returns {{ yaw?: number, tilt?: number, zoom?: number } | "reset" | null} relative change
 *   (zoom is a factor), "reset", or null for a key the viewer leaves to the page.
 */
export function keyAction(key) {
  const actions = {
    ArrowLeft: { yaw: -KEY_STEPS.yaw },
    ArrowRight: { yaw: KEY_STEPS.yaw },
    ArrowUp: { tilt: KEY_STEPS.tilt },
    ArrowDown: { tilt: -KEY_STEPS.tilt },
    "+": { zoom: KEY_STEPS.zoom },
    "=": { zoom: KEY_STEPS.zoom },
    "-": { zoom: 1 / KEY_STEPS.zoom },
    _: { zoom: 1 / KEY_STEPS.zoom },
    0: "reset",
    Home: "reset",
  };
  return actions[key] ?? null;
}

/**
 * Listens for input on a viewer's stage and its buttons.
 * @param {{ stage: HTMLElement, zoomIn: HTMLElement, zoomOut: HTMLElement, reset: HTMLElement }} parts -
 *   the focusable box around the canvas and its zoom and reset buttons.
 * @param {{ turn: Function, zoom: Function, reset: Function }} on - turn(yawDelta, tiltDelta),
 *   zoom(factor), reset(); each call counts as the visitor's interaction.
 */
export function attachControls({ stage, zoomIn, zoomOut, reset }, on) {
  zoomIn.addEventListener("click", () => on.zoom(1.25));
  zoomOut.addEventListener("click", () => on.zoom(1 / 1.25));
  reset.addEventListener("click", () => on.reset());
  const pointers = new Map();
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  stage.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || event.target.closest("button")) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
    if (event.pointerType === "mouse") {
      stage.setPointerCapture(event.pointerId);
      event.preventDefault(); // no text selection while dragging
    }
  });

  stage.addEventListener("pointermove", (event) => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const [dx, dy] = [event.clientX - last.x, event.clientY - last.y];
    if (pointers.size === 2) {
      const before = spread();
      last.x = event.clientX;
      last.y = event.clientY;
      const after = spread();
      if (before > 0 && after > 0) on.zoom(after / before);
      on.turn(0, (dy / 2) * DEGREES_PER_PIXEL.tilt);
      return;
    }
    last.x = event.clientX;
    last.y = event.clientY;
    // A finger only turns: its vertical motion belongs to the page's scroll.
    const tilt = last.type === "mouse" ? dy * DEGREES_PER_PIXEL.tilt : 0;
    on.turn(dx * DEGREES_PER_PIXEL.yaw, tilt);
  });

  const release = (event) => pointers.delete(event.pointerId);
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    stage.addEventListener(type, release);

  stage.addEventListener(
    "wheel",
    (event) => {
      if (!event.ctrlKey) return; // a plain wheel scrolls the post
      event.preventDefault();
      on.zoom(Math.exp(-Math.max(-50, Math.min(50, event.deltaY)) * 0.004));
    },
    { passive: false },
  );

  stage.addEventListener("keydown", (event) => {
    if (event.target !== stage || event.altKey || event.metaKey || event.ctrlKey) return;
    const action = keyAction(event.key);
    if (!action) return;
    event.preventDefault();
    if (action === "reset") on.reset();
    else if (action.zoom) on.zoom(action.zoom);
    else on.turn(action.yaw ?? 0, action.tilt ?? 0);
  });
}
