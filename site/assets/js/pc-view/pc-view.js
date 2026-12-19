/**
 * <pc-view>: an orbitable point cloud drawn with Canvas 2D (README.md in this folder).
 * Its inner <img> stays on screen until the bundle is drawn, so a reader
 * without JavaScript, or on a failed download, still sees the object.
 */
import { DEFAULT_VIEW } from "./camera.js";
import { colourPoints, legendFor, themeColours } from "./colour.js";
import { attachControls } from "./controls.js";
import { decode, pickFrame } from "./decode.js";
import { createGroupStore } from "./link.js";
import { buildChrome, legendCaption, renderChannelButtons, renderLegend } from "./markup.js";
import { createRenderer } from "./render.js";

/** The page's linked groups; exported so a post's script can read or drive them. */
export const groups = createGroupStore();
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const viewers = new Set();
let ownGroups = 0;

// Fetch and draw only near the viewport: a page may hold a dozen viewers.
const nearViewport = new IntersectionObserver(
  (entries) => entries.filter((entry) => entry.isIntersecting).forEach((entry) => entry.target.load()),
  { rootMargin: "300px 0px" },
);
const resized = new ResizeObserver((entries) =>
  entries.forEach(({ target }) => target.parentElement.redraw()),
);
const restyleAll = () => viewers.forEach((viewer) => viewer.restyle());
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", restyleAll);
/** The visitor's first interaction anywhere hides every "Drag to turn" hint. */
const hideHints = () => viewers.forEach((viewer) => viewer.parts.hint.remove());

class PcView extends HTMLElement {
  static observedAttributes = ["channel", "frame"];
  #data = null;
  #active = null;
  #group = null;
  #queued = false;
  #renderer = null;
  #ring = "";
  #listener = (change) => this.#onGroupChange(change);

  connectedCallback() {
    if (!this.parts) {
      this.parts = buildChrome(this, matchMedia("(pointer: coarse)").matches);
      this.#renderer = createRenderer(this.parts.canvas);
      this.#wireControls();
      this.dataset.state = "idle";
    }
    this.#group = this.getAttribute("group") || `pc-view-${ownGroups++}`;
    // yaw and tilt attributes give the opening view, so the first frame can match the still picture.
    const turn = ["yaw", "tilt"].map((name) =>
      this.hasAttribute(name) ? Number(this.getAttribute(name)) : NaN,
    );
    groups.join(
      this.#group,
      this.#listener,
      turn.some(Number.isFinite) ? { yaw: turn[0], tilt: turn[1] } : null,
    );
    viewers.add(this);
    nearViewport.observe(this);
    resized.observe(this.parts.stage);
  }

  disconnectedCallback() {
    groups.leave(this.#group, this.#listener);
    viewers.delete(this);
    nearViewport.unobserve(this);
    resized.unobserve(this.parts.stage);
  }

  attributeChangedCallback(name, before, after) {
    if (before === after || !this.#data) return;
    if (name === "channel") this.#useChannel(after, true);
    else this.restyle();
  }

  /** The active channel's name. Setting it switches every viewer of the group that has it. */
  get channel() {
    return this.#active ?? this.getAttribute("channel");
  }
  set channel(name) {
    this.setAttribute("channel", name);
  }

  /** The shown frame of the active channel, 0-based; a step slider sets it. */
  get frame() {
    const entry = this.#channelEntry();
    return entry ? pickFrame(entry, this.getAttribute("frame")) : 0;
  }
  set frame(index) {
    this.setAttribute("frame", String(index));
  }

  /** How many frames the active channel has (1 before loading). */
  get frames() {
    return this.#channelEntry()?.frames.length ?? 1;
  }

  /** The group's camera, { yaw, tilt, zoom }; setting it moves every viewer of the group. */
  get view() {
    return this.#group ? groups.get(this.#group).view : { ...DEFAULT_VIEW };
  }
  set view(view) {
    groups.setView(this.#group, view, this);
  }

  /** Puts the group's camera back to its starting view. */
  reset() {
    groups.setView(this.#group, groups.get(this.#group).home, this);
  }

  /** Fetches and draws the bundle once; on failure the still image stays (data-state="error"). */
  async load() {
    if (this.dataset.state !== "idle") return;
    nearViewport.unobserve(this);
    this.dataset.state = "loading";
    try {
      const response = await fetch(this.getAttribute("src"));
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      this.#data = decode(await response.arrayBuffer());
    } catch {
      this.dataset.state = "error";
      return;
    }
    const shared = groups.get(this.#group).channel;
    const wanted = [shared, this.getAttribute("channel")].find((name) => this.#channelEntry(name));
    this.#useChannel(wanted ?? this.#data.channels[0].name, false);
    this.#drawNow();
    this.dataset.state = "ready";
    this.dispatchEvent(new CustomEvent("pcview-ready", { bubbles: true }));
    if (this.hasAttribute("hint") && !reducedMotion.matches) groups.nudge(this.#group);
  }

  /** Re-reads the theme's colours and redraws (the page's colour scheme changed). */
  restyle() {
    const entry = this.#channelEntry();
    if (!entry) return;
    const colours = themeColours(getComputedStyle(this));
    this.#ring = colours.ring;
    this.#renderer.setStyle(colourPoints(entry, entry.frames[this.frame], colours), colours.fade);
    renderLegend(this.parts.legend, legendFor(entry, colours), legendCaption(entry, this.frame));
    if (this.hasAttribute("controls") && this.#data.channels.length > 1) {
      renderChannelButtons(
        this.parts.channels,
        this.#data.channels,
        this.#active,
        (name) => (this.channel = name),
      );
    }
    this.redraw();
  }

  /** Schedules one draw on the next animation frame; nothing runs while nothing changes. */
  redraw() {
    if (this.#queued || !this.#data) return;
    this.#queued = true;
    requestAnimationFrame(() => {
      this.#queued = false;
      this.#drawNow();
    });
  }

  #drawNow() {
    const { clientWidth: width, clientHeight: height } = this.parts.stage;
    if (width === 0 || height === 0) return; // hidden: the ResizeObserver redraws once shown
    const ratio = devicePixelRatio || 1;
    this.#renderer.draw(this.#data.positions, this.view, { width, height, ratio, ring: this.#ring });
  }

  #channelEntry(name = this.#active) {
    return this.#data?.channels.find((channel) => channel.name === name);
  }

  #useChannel(name, share) {
    if (!this.#channelEntry(name)) return;
    this.#active = name;
    this.restyle();
    if (share) groups.setChannel(this.#group, name, this);
  }

  #onGroupChange(change) {
    if (change === "view") {
      this.redraw();
      this.dispatchEvent(new CustomEvent("pcview-viewchange", { detail: this.view }));
      return;
    }
    const shared = groups.get(this.#group).channel;
    if (shared !== this.#active && this.#channelEntry(shared)) this.setAttribute("channel", shared);
  }

  #wireControls() {
    const move = (change) => {
      hideHints();
      groups.setView(this.#group, change, this, true);
    };
    attachControls(this.parts, {
      turn: (yaw, tilt) => move({ yaw: this.view.yaw + yaw, tilt: this.view.tilt + tilt }),
      zoom: (factor) => move({ zoom: this.view.zoom * factor }),
      reset: () => move(groups.get(this.#group).home),
    });
  }
}

if (!customElements.get("pc-view")) customElements.define("pc-view", PcView);
