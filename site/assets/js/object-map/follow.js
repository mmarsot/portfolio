/**
 * Keeps part 2's object map in step with the layer viewer under it. The viewer's state is read
 * from its own controls (network, slider place, kept class, names on the map), since its code is
 * a pinned build: any change the viewer makes to its own page (it rewrites the layer's title on
 * every move, and marks the kept class) triggers a check. A new place or network starts the same
 * slide the viewer runs, with its timing and easing, so the two maps move together.
 */
import { blend, positionsAt } from "./data.js";

/** The viewer's slide from one map to the next, and its easing. */
const SLIDE_MS = 450;
const ease = (share) => (share < 0.5 ? 2 * share * share : 1 - (-2 * share + 2) ** 2 / 2);

/**
 * @param {HTMLElement} root - the viewer's root, holding its controls.
 * @param {object} data - from readBundle.
 * @param {object} state - the map's state: shown, kept, names and hover are written here.
 * @param {{ draw: () => void, tell: () => void }} redraw - draw for a frame of a slide; tell once settled.
 */
export function followViewer(root, data, state, { draw, tell }) {
  const byId = (id) => root.querySelector(`#lv-${id}`);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const network = () =>
    byId("states").querySelector("input:checked")?.value === "before" ? "before" : "after";
  const where = () => ({ key: `${network()}:${byId("layer").value}`, place: Number(byId("layer").value) });
  const keptClass = () => {
    const item = [...byId("classes").children].find((li) => li.firstChild?.classList.contains("active"));
    return item ? Number(item.dataset.label) : -1;
  };
  // The map starts where the viewer stands, so a pointer that arrives first finds the dots placed.
  const slide = { from: null, target: null, startedAt: 0, key: where().key, frame: 0 };
  state.shown = positionsAt(data, network(), where().place);
  let dragging = false;
  // The viewer jumps without a slide while its slider is dragged; so does this map.
  byId("layer").addEventListener("input", () => (dragging = true));

  function step(now) {
    slide.startedAt ||= now;
    const share = Math.min(1, (now - slide.startedAt) / SLIDE_MS);
    state.shown = blend(slide.from, slide.target, ease(share));
    if (share < 1) {
      draw();
      slide.frame = requestAnimationFrame(step);
    } else {
      slide.from = null;
      tell();
    }
  }

  function sync() {
    const { key, place } = where();
    const [kept, names] = [keptClass(), byId("names").checked];
    const settled = kept !== state.kept || names !== state.names;
    Object.assign(state, { kept, names });
    if (key !== slide.key) {
      const target = positionsAt(data, network(), place);
      cancelAnimationFrame(slide.frame);
      Object.assign(slide, { key, target, from: state.shown, startedAt: 0 });
      if (dragging || reducedMotion.matches) {
        [state.shown, slide.from] = [target, null];
        tell();
      } else {
        slide.frame = requestAnimationFrame(step);
      }
      dragging = false;
    } else if (settled) {
      tell();
    }
  }
  new MutationObserver(sync).observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: ["class"],
  });
  byId("names").addEventListener("change", sync);

  // Pointing at a class in the viewer's list lights it on this map too, as on the viewer's.
  const classes = byId("classes");
  const classOf = (event) => Number(event.target.closest("li")?.dataset.label ?? -1);
  classes.addEventListener("pointerover", (event) => (state.hover = classOf(event)));
  classes.addEventListener("focusin", (event) => (state.hover = classOf(event)));
  for (const type of ["pointerout", "focusout"]) classes.addEventListener(type, () => (state.hover = -1));
  for (const type of ["pointerover", "pointerout", "focusin", "focusout"]) {
    classes.addEventListener(type, () => state.shown && draw());
  }
}
