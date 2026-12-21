/**
 * Part 2's object map, fused with the layer viewer: it paints over the viewer's map in the page's
 * theme, following the viewer's layer, slide, network and class choice, and adds a lens that
 * spreads out the dots under it and says what group it covers, dots a reader can pick to see
 * their class and the network's answer, and the mistakes outlined. The four odd objects are
 * ringed and numbered. A picked dot opens a small card beside it, with an odd object's 3D scan.
 * It reads only the page's own layer bundle; without it, the viewer's own map stays.
 */
import { drawMap, readTheme, throughLens } from "./draw.js";
import { fillCard, make, placeCard } from "./scan.js";
import { classMedians, nearestObjects, objectsInLens, readBundle } from "./data.js";
import { followViewer } from "./follow.js";
import { describeGroup, summarise, withArticle } from "./data.js";
import { rewordViewer } from "./wording.js";

const REACH_PIXELS = 12;
const LENS_SHARE = 0.13;
/** The strip the viewer keeps at the top of its map for the layer's title. */
const TITLE_BAND = 52;

async function start(root) {
  const response = await fetch(root.dataset.bundle);
  if (!response.ok) return;
  const data = readBundle(await response.json());
  const byId = (id) => root.querySelector(`#lv-${id}`);
  const items = [...root.querySelectorAll("[data-case]")];
  const caseLayer = data.layers.find(({ key }) => key === root.dataset.caseLayer) ?? data.layers.at(-1);
  const cases = nearestObjects(
    caseLayer.positions,
    items.map((item) => [Number(item.dataset.x), Number(item.dataset.y)]),
  );
  const panel = root.querySelector(".object-map-panel");
  const card = make("div", {
    class: "object-map-card",
    role: "group",
    "aria-label": "Picked dot",
    hidden: "",
  });
  const mistakesBox = root.querySelector(".object-map-mistakes");
  const canvas = make("canvas", { class: "object-map-canvas", tabindex: "0", role: "img" });
  canvas.setAttribute("aria-label", root.dataset.label);
  byId("view").append(canvas, card);
  root.classList.add("object-map-live");
  const context = canvas.getContext("2d");
  const state = { lens: null, selected: -1, hover: -1, showMistakes: true, cardOf: -1, shown: null };
  Object.assign(state, { kept: -1, names: null });

  const highlight = () => (state.hover >= 0 ? state.hover : state.kept);
  const box = () => canvas.getBoundingClientRect();
  const frame = () => {
    const { width, height } = box();
    const tall = Math.max(1, height - TITLE_BAND);
    const side = Math.min(width, tall);
    return { scale: side / (2 * data.reach), cx: width / 2, cy: TITLE_BAND + tall / 2, side };
  };
  const place = (object) => {
    const { scale, cx, cy } = frame();
    return [cx + state.shown[2 * object] * scale, cy - state.shown[2 * object + 1] * scale];
  };
  const lensAt = ([x, y], pinned) => ({ x, y, radius: LENS_SHARE * frame().side, pinned });
  const underLens = () => {
    const { scale, cx, cy } = frame();
    const centre = [(state.lens.x - cx) / scale, (cy - state.lens.y) / scale];
    return objectsInLens(state.shown, centre, state.lens.radius / scale);
  };

  function draw() {
    if (!state.shown) return;
    const { width, height } = box();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const { scale, cx, cy } = frame();
    const names =
      state.names &&
      classMedians(state.shown, data.labels, data.classes.length).map(({ label, x, y }) => {
        return { label, x: cx + x * scale, y: cy - y * scale };
      });
    const theme = readTheme(root);
    drawMap(context, { ...state, width, height, place, data, cases, names, theme, highlight: highlight() });
    if (state.selected >= 0) {
      const lens = state.lens?.pinned ? state.lens : null;
      placeCard(card, throughLens(place(state.selected), lens), lens, { width, height });
    }
  }

  const unpick = () => {
    state.selected = -1;
    tell();
    canvas.focus();
  };

  function tell() {
    if (!state.shown) return;
    const at = cases.indexOf(state.selected);
    const object = state.selected;
    const truth = object >= 0 && data.classes[data.labels[object]].name;
    const answer = object >= 0 && data.predicted && data.classes[data.predicted[object]].name;
    const named = !answer ? "" : answer === truth ? "named right" : `taken for ${withArticle(answer)}`;
    if (object !== state.cardOf) {
      state.cardOf = object;
      card.hidden = object < 0;
      if (object >= 0) {
        const target = at >= 0 ? document.querySelector(items[at].dataset.href) : null;
        const title = at >= 0 ? `Case ${at + 1}` : answer && answer !== truth ? "A mistake" : "A test object";
        fillCard(card, { title, truth, answer, target, number: at + 1 }, unpick);
      }
    }
    if (object >= 0) {
      const odd = at >= 0 ? ` It is case ${at + 1} of the error study; turn its scan beside the dot.` : "";
      panel.textContent = `This dot: ${withArticle(truth)}, ${named} by the fine-tuned network.${odd}`;
    } else if (state.lens) {
      panel.textContent = describeGroup(summarise(underLens(), data), "Under the lens");
    } else if (state.kept >= 0) {
      const members = data.labels.flatMap((label, object) => (label === state.kept ? [object] : []));
      panel.textContent = describeGroup(summarise(members, data), `All ${data.classes[state.kept].name}s`);
    } else {
      panel.textContent = panel.dataset.idle;
    }
    draw();
  }

  /**
   * The object nearest a pointer, within reach, or -1. A lens that follows the pointer pushes the
   * dot under it outwards, so then the dot's own place counts; under a pinned lens, its drawn place.
   */
  function objectAt([x, y]) {
    let best = -1;
    let bestDistance = REACH_PIXELS;
    const lens = state.lens?.pinned ? state.lens : null;
    data.labels.forEach((_, object) => {
      const [px, py] = throughLens(place(object), lens);
      const distance = Math.hypot(px - x, py - y);
      if (distance < bestDistance) [best, bestDistance] = [object, distance];
    });
    return best;
  }
  const pointer = (event) => [event.clientX - box().left, event.clientY - box().top];

  card.addEventListener("keydown", (event) => event.key === "Escape" && unpick());
  canvas.addEventListener("pointermove", (event) => {
    if (state.lens?.pinned || event.pointerType === "touch") return;
    state.lens = lensAt(pointer(event), false);
    tell();
  });
  canvas.addEventListener("pointerleave", () => {
    if (state.lens?.pinned) return;
    state.lens = null;
    tell();
  });
  canvas.addEventListener("click", (event) => {
    const spot = pointer(event);
    const object = objectAt(spot);
    if (object >= 0 && object !== state.selected) {
      state.selected = object;
      if (!state.lens?.pinned) state.lens = lensAt(spot, true);
    } else if (state.lens?.pinned && object < 0) {
      Object.assign(state, { selected: -1, lens: null });
    } else {
      Object.assign(state, { selected: -1, lens: lensAt(spot, true) });
    }
    tell();
  });
  // From the keyboard: arrows move a pinned lens, Enter picks the dot nearest its centre, Escape clears.
  canvas.addEventListener("keydown", (event) => {
    const step = 0.04 * frame().side;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[event.key]) {
      const { x, y } = state.lens ?? { x: frame().cx, y: frame().cy };
      state.lens = lensAt([x + moves[event.key][0], y + moves[event.key][1]], true);
      state.selected = -1;
    } else if (event.key === "Enter" && state.lens) {
      state.selected = underLens()[0] ?? -1;
    } else if (event.key === "Escape") {
      Object.assign(state, { selected: -1, lens: null });
    } else {
      return;
    }
    event.preventDefault();
    tell();
  });
  mistakesBox.addEventListener("change", () => {
    state.showMistakes = mistakesBox.checked;
    draw();
  });
  followViewer(root, data, state, { draw, tell });
  new ResizeObserver(draw).observe(canvas);
  // The card grows once its 3D scan has drawn its buttons: keep it within the map.
  new ResizeObserver(() => state.selected >= 0 && draw()).observe(card);
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", draw);
}

if (typeof document !== "undefined") {
  for (const root of document.querySelectorAll(".object-map")) {
    rewordViewer(root);
    start(root).catch(() => {});
  }
}
