/**
 * The swap player's chart on the page: scene.js's marks as inline SVG, each mark's role its class,
 * so swap-player.css colours it from the page's theme (the page's policy forbids the inline
 * <style> a drawn SVG file carries). Panels and tick rows keep a fixed drawing size; the strip is
 * redrawn at its width on screen, so its text stays at its set size on a phone and on a wide page.
 */
import { PANEL, STRIP, TICKS } from "./layout.js";
import { panelScene, stripScene, ticksScene } from "./scene.js";

const SVG = "http://www.w3.org/2000/svg";

/** A new SVG element of a given drawing size. */
function canvas(document, width, height, attributes = {}) {
  const svg = document.createElementNS(SVG, "svg");
  for (const [name, value] of Object.entries({
    viewBox: `0 0 ${width} ${height}`,
    width,
    height,
    ...attributes,
  })) {
    svg.setAttribute(name, String(value));
  }
  return svg;
}

/** Replaces an SVG's content with marks. */
function paint(svg, marks) {
  svg.replaceChildren(
    ...marks.map(({ tag, role, attributes, text }) => {
      const node = svg.ownerDocument.createElementNS(SVG, tag);
      node.setAttribute("class", role);
      for (const [name, value] of Object.entries(attributes)) {
        node.setAttribute(name, typeof value === "number" ? String(Number(value.toFixed(1))) : value);
      }
      if (text !== undefined) node.textContent = text;
      return node;
    }),
  );
}

/**
 * One order's plot and the tick row under its slider.
 * @param {Document} document
 * @param {object} data - swap-player.json.
 * @param {"first" | "second"} order
 * @returns {{ plot: SVGSVGElement, ticks: SVGSVGElement, show: (step: number) => void }}
 */
export function buildPanel(document, data, order) {
  const plot = canvas(document, PANEL.width, PANEL.height, {
    class: "swap-plot-drawing",
    "aria-hidden": "true",
  });
  const ticks = canvas(document, PANEL.width, TICKS.height, {
    class: "swap-ticks-drawing",
    "aria-hidden": "true",
  });
  paint(ticks, ticksScene());
  return { plot, ticks, show: (step) => paint(plot, panelScene(data, order, step)) };
}

/**
 * The strip of the picked region's 64 jumps, drawn at its own width on screen.
 * @param {Document} document
 * @param {object} data - swap-player.json.
 * @param {HTMLElement} box - the element the strip fills.
 * @returns {{ svg: SVGSVGElement, show: (step: number) => void }}
 */
export function buildStrip(document, data, box) {
  const svg = canvas(document, 320, STRIP.height, { class: "swap-strip-drawing", "aria-hidden": "true" });
  let shown = 0;
  const draw = () => {
    const width = Math.max(240, Math.round(box.clientWidth || 320));
    svg.setAttribute("viewBox", `0 0 ${width} ${STRIP.height}`);
    svg.setAttribute("width", String(width));
    paint(svg, stripScene(data, shown, width));
  };
  new ResizeObserver(() => shown && draw()).observe(box);
  return {
    svg,
    show: (step) => {
      shown = step;
      draw();
    },
  };
}
