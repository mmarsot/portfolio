/**
 * The HTML around the canvas: the stage (still image, canvas, zoom and reset
 * buttons, hint), then a footer with the legend and the channel buttons. The
 * legend is HTML, not canvas, so it is selectable, zoomable and read aloud.
 * Styles live in pc-view.css; nothing here writes a style attribute.
 */

let nextId = 0;

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function button(className, text, label) {
  const element = make("button", className, text);
  element.type = "button";
  if (label) element.setAttribute("aria-label", label);
  return element;
}

/**
 * Builds the viewer's parts around its still image.
 * @param {HTMLElement} host - the pc-view element; its <img> moves into the stage.
 * @param {boolean} coarse - true on touch screens, which get a different hint.
 * @returns {Record<string, HTMLElement>} the parts the element drives.
 */
export function buildChrome(host, coarse) {
  const helpId = `pcv-help-${nextId++}`;
  const stage = make("div", "pcv-stage");
  stage.tabIndex = 0;
  stage.setAttribute("role", "application");
  stage.setAttribute("aria-roledescription", "3D viewer");
  stage.setAttribute("aria-label", host.getAttribute("label") || "3D point cloud");
  stage.setAttribute("aria-describedby", helpId);
  const still = host.querySelector(":scope > img");
  if (still) stage.append(still);
  const canvas = make("canvas", "pcv-canvas");
  canvas.setAttribute("aria-hidden", "true");
  const tools = make("div", "pcv-tools");
  const zoomIn = button("pcv-button", "+", "Zoom in");
  const zoomOut = button("pcv-button", "\u2212", "Zoom out");
  const reset = button("pcv-button pcv-reset", "\u21ba ", "Reset view");
  reset.append(make("span", "pcv-reset-text", "Reset view"));
  tools.append(zoomIn, zoomOut, reset);
  const hint = make("p", "pcv-hint", coarse ? "Swipe sideways to turn" : "Drag to turn");
  hint.setAttribute("aria-hidden", "true");
  const help = make("p", "pcv-help", "Arrow keys turn and tilt, plus and minus zoom, 0 resets the view.");
  help.id = helpId;
  stage.append(canvas, tools, hint, help);
  const foot = make("div", "pcv-foot");
  const legend = make("div", "pcv-legend");
  const channels = make("div", "pcv-channels");
  channels.setAttribute("role", "group");
  channels.setAttribute("aria-label", "Colour by");
  foot.append(legend, channels);
  host.append(stage, foot);
  return { stage, canvas, zoomIn, zoomOut, reset, hint, legend, channels };
}

/**
 * The legend's title: the channel's title, and the frame when it has several.
 * @param {{ name: string, title?: string, frames: unknown[], frameLabels?: string[] }} channel - a decoded channel.
 * @param {number} frame - the shown frame.
 * @returns {string} e.g. "Attention \u00b7 layer 4 of 6", or "Attention \u00b7 step 4 of 6" without labels.
 */
export function legendCaption(channel, frame) {
  const title = channel.title ?? channel.name;
  if (channel.frames.length < 2) return title;
  return `${title} \u00b7 ${channel.frameLabels?.[frame] ?? `step ${frame + 1} of ${channel.frames.length}`}`;
}

/**
 * Fills the legend for the active channel.
 * @param {HTMLElement} legend - the legend box.
 * @param {object} entry - from legendFor(): swatches, or a gradient with end labels.
 * @param {string} [caption] - the channel's title and frame, e.g. "Saliency · step 3 of 6".
 */
export function renderLegend(legend, entry, caption) {
  legend.replaceChildren();
  if (caption) legend.append(make("span", "pcv-legend-title", caption));
  if (entry.swatches) {
    for (const swatch of entry.swatches) {
      const item = make("span", swatch.muted ? "pcv-key pcv-key-muted" : "pcv-key");
      const dot = make("span", "pcv-swatch");
      dot.style.backgroundColor = swatch.colour; // CSSOM, allowed by the page's CSP
      item.append(dot, swatch.muted ? `${swatch.label} (faint)` : swatch.label);
      legend.append(item);
    }
    return;
  }
  const ramp = make("span", "pcv-ramp");
  const bar = make("span", "pcv-ramp-bar");
  bar.style.backgroundImage = entry.gradient;
  const ends = make("span", "pcv-ramp-ends");
  ends.append(
    ...[entry.low, entry.mid, entry.high]
      .filter((text) => text !== undefined)
      .map((text) => make("span", "", text)),
  );
  ramp.append(bar, ends);
  legend.append(ramp);
}

/**
 * Shows one button per channel when the viewer offers a choice.
 * @param {HTMLElement} box - the channel button group.
 * @param {{ name: string, title?: string }[]} channels - the bundle's channels.
 * @param {string} active - the active channel's name.
 * @param {(name: string) => void} pick - called with the chosen channel's name.
 */
export function renderChannelButtons(box, channels, active, pick) {
  // Built once and then only updated, so the pressed button keeps keyboard focus.
  if (box.children.length !== channels.length) {
    box.replaceChildren(
      ...channels.map((channel) => {
        const choice = button("pcv-choice", channel.title ?? channel.name);
        choice.dataset.channel = channel.name;
        choice.addEventListener("click", () => pick(channel.name));
        return choice;
      }),
    );
  }
  for (const choice of box.children)
    choice.setAttribute("aria-pressed", String(choice.dataset.channel === active));
}
