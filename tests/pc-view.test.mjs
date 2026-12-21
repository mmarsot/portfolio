/**
 * The <pc-view> point-cloud viewer (site/assets/js/pc-view/README.md): its
 * bundle format, camera, linked groups, colours and frames, tested through the
 * modules' exported functions, and its markup contract on every page that
 * uses it (and on the unpublished QA page in tools/pc-view-demo/).
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { parse } from "node-html-parser";
import { listPages, readPage, siteRoot } from "./site-files.mjs";

const folder = path.join(siteRoot, "assets/js/pc-view");
const load = (file) => import(pathToFileURL(path.join(folder, file)).href);
const { decode, encode, pickFrame } = await load("decode.js");
const { DEFAULT_VIEW, TILT_LIMIT, clampView, depthOrder, project } = await load("camera.js");
const { createGroupStore } = await load("link.js");
const { RAMP_STEPS, colourPoints, legendFor, rampColour, rampStep } = await load("colour.js");
const { keyAction } = await load("controls.js");
const { legendCaption } = await load("markup.js");

const demoPath = path.resolve(siteRoot, "../tools/pc-view-demo/index.html");
const colours = {
  category: [
    [0, 114, 178],
    [213, 94, 0],
  ],
  muted: [140, 133, 119],
  scalar: [
    [10, 10, 10],
    [128, 0, 0],
    [250, 250, 0],
  ],
  diverging: [
    [0, 0, 255],
    [200, 200, 200],
    [255, 120, 0],
  ],
};

/** A seeded cloud inside the unit sphere: a reproducible stand-in for an object. */
function cloud(count, seed = 7) {
  let state = seed;
  const random = () => ((state = (state * 1103515245 + 12345) % 2 ** 31) / 2 ** 31) * 2 - 1;
  const positions = new Float32Array(count * 3);
  for (let at = 0; at < positions.length; at += 3) {
    const [x, y, z] = [random(), random(), random()];
    const norm = Math.max(1, Math.hypot(x, y, z));
    positions.set([x / norm, y / norm, z / norm], at);
  }
  return positions;
}

describe("pc-view bundle format", () => {
  test("a bundle decodes to the points and channels it was written with", () => {
    // A reader sees the object where the exporter put it: positions survive within the
    // 16-bit quantisation step, and every channel value, label and frame is exact.
    const positions = cloud(2048);
    const part = Uint8Array.from({ length: 2048 }, (_, index) => (index % 5 === 0 ? 1 : 0));
    const signed = Int8Array.from({ length: 2048 }, (_, index) => (index % 255) - 127);
    const steps = [0, 1, 2].map((frame) => Uint8Array.from({ length: 2048 }, (_, i) => (i + frame) % 256));
    const bundle = encode({
      positions,
      meta: { class: "chair" },
      channels: [
        { name: "part", kind: "category", labels: ["object", "background"], frames: [part] },
        { name: "evidence", kind: "diverging", frames: [signed] },
        { name: "attention", kind: "scalar", frameLabels: ["a", "b", "c"], frames: steps },
      ],
    });
    const decoded = decode(bundle);
    assert.equal(decoded.count, 2048);
    assert.deepEqual(decoded.meta, { class: "chair" });
    const worst = positions.reduce(
      (max, value, index) => Math.max(max, Math.abs(value - decoded.positions[index])),
      0,
    );
    assert.ok(worst <= 0.5 / 32767 + 1e-7, `position error ${worst}`);
    assert.deepEqual([...decoded.channels[0].frames[0]], [...part]);
    assert.deepEqual(decoded.channels[0].labels, ["object", "background"]);
    assert.deepEqual([...decoded.channels[1].frames[0]], [...signed]);
    assert.deepEqual(
      decoded.channels[2].frames.map((frame) => [...frame]),
      steps.map((frame) => [...frame]),
    );
    const twoChannels = encode({ positions, channels: decoded.channels.slice(0, 2) });
    assert.ok(twoChannels.byteLength <= 20_000, `2,048 points, 2 channels: ${twoChannels.byteLength} B`);
  });

  test("a file that is not a whole pcv version 1 bundle is refused", () => {
    // A wrong or truncated download must fail loudly so the viewer keeps its still image,
    // instead of drawing garbage.
    const good = encode({
      positions: cloud(4),
      channels: [{ name: "p", kind: "category", frames: [[0, 1, 0, 1]] }],
    });
    const wrongMagic = new Uint8Array(good.slice(0));
    wrongMagic[0] = 0;
    const wrongVersion = new Uint8Array(good.slice(0));
    wrongVersion[3] = 2;
    assert.throws(() => decode(wrongMagic.buffer), /not a pcv bundle/);
    assert.throws(() => decode(wrongVersion.buffer), /version 2/);
    assert.throws(() => decode(good.slice(0, good.byteLength - 1)), /length/);
  });

  test("every QA bundle decodes and carries the object/background channel", () => {
    // The demo objects are written by the exporter in Python; reading them here proves the
    // Python writer and the browser reader agree on the frozen format.
    const bundles = path.join(path.dirname(demoPath), "bundles");
    const files = readdirSync(bundles).filter((file) => file.endsWith(".pcv"));
    assert.ok(files.length >= 3);
    for (const file of files) {
      const decoded = decode(new Uint8Array(readFileSync(path.join(bundles, file))).buffer);
      assert.equal(decoded.channels[0].name, "part", file);
      assert.ok(
        decoded.positions.every((value) => Math.abs(value) <= 1),
        file,
      );
    }
  });
});

describe("pc-view camera", () => {
  test("up in the data stays up on screen at every turn and tilt", () => {
    // Objects stand on their floor: whatever the visitor does, a point above another
    // is drawn above it (screen y grows downwards).
    const column = new Float32Array([0.2, 0.1, -0.8, 0.2, 0.1, 0.8]);
    for (const yaw of [-180, -90, -35, 0, 45, 135]) {
      for (const tilt of [-TILT_LIMIT, -30, 0, 18, TILT_LIMIT]) {
        const screen = project(column, { yaw, tilt, zoom: 1 }, 600, 450);
        assert.ok(screen.y[1] < screen.y[0], `yaw ${yaw}, tilt ${tilt}`);
      }
    }
  });

  test("far points are drawn first so near ones cover them", () => {
    // Without painter's order the back of a chair would show through its seat.
    const screen = project(cloud(500), { yaw: 30, tilt: 20, zoom: 1 }, 600, 450);
    const order = depthOrder(screen.depth);
    assert.equal(new Set(order).size, 500, "every point is drawn once");
    for (let at = 1; at < order.length; at++) {
      assert.ok(screen.depth[order[at]] <= screen.depth[order[at - 1]] + 2 / 1024, `position ${at}`);
    }
  });

  test("the camera never turns past the pole or zooms out of range", () => {
    // An upside-down or vanishing object would lose the reader; yaw wraps instead of growing.
    assert.deepEqual(clampView({ yaw: 190, tilt: 120, zoom: 99 }), { yaw: -170, tilt: TILT_LIMIT, zoom: 4 });
    assert.deepEqual(clampView({ tilt: -120, zoom: 0 }), {
      yaw: DEFAULT_VIEW.yaw,
      tilt: -TILT_LIMIT,
      zoom: 0.6,
    });
  });

  test("keys turn, tilt, zoom and reset, and leave scrolling keys to the page", () => {
    // Keyboard visitors can do everything a mouse can; space and page keys still scroll the post.
    assert.deepEqual(keyAction("ArrowLeft"), { yaw: -10 });
    assert.deepEqual(keyAction("ArrowUp"), { tilt: 8 });
    assert.ok(keyAction("+").zoom > 1 && keyAction("-").zoom < 1);
    assert.equal(keyAction("0"), "reset");
    assert.equal(keyAction("Home"), "reset");
    for (const key of [" ", "PageDown", "End", "Tab", "a"]) assert.equal(keyAction(key), null, key);
  });
});

describe("pc-view linked groups", () => {
  test("viewers of one group turn and recolour together, other groups stay put", () => {
    // Two objects being compared keep the same angle and the same colouring.
    const store = createGroupStore();
    const heard = [];
    store.join("pair", (change) => heard.push(`a:${change}`));
    store.join("pair", (change) => heard.push(`b:${change}`));
    store.join("other", (change) => heard.push(`c:${change}`));
    store.setView("pair", { yaw: 40 }, null, true);
    store.setChannel("pair", "saliency");
    assert.deepEqual(heard, ["a:view", "b:view", "a:channel", "b:channel"]);
    assert.equal(store.get("pair").view.yaw, 40);
    assert.equal(store.get("pair").channel, "saliency");
    assert.deepEqual(store.get("other").view, { ...DEFAULT_VIEW });
  });

  test("a group opens at the view its first viewer asks for, and reset returns there", () => {
    // A post sets the opening view so the first frame shows the object from the same side as its
    // still picture; a later viewer of the group must not move it, and reset must come back to it.
    const store = createGroupStore();
    const first = store.join("row", () => {}, { yaw: 36.5, tilt: 24.4 });
    assert.deepEqual([first.view.yaw, first.view.tilt, first.view.zoom], [36.5, 24.4, 1]);
    const second = store.join("row", () => {}, { yaw: -90, tilt: 0 });
    assert.deepEqual([second.view.yaw, second.view.tilt], [36.5, 24.4]);
    store.setView("row", { yaw: 120, zoom: 2 }, null, true);
    store.setView("row", store.get("row").home);
    assert.deepEqual(store.get("row").view, { yaw: 36.5, tilt: 24.4, zoom: 1 });
    assert.deepEqual(store.join("plain", () => {}).view, { yaw: -35, tilt: 18, zoom: 1 });
  });

  test("only the visitor's own moves count as interaction", () => {
    // The one-time hint nudge stops for good once the visitor has turned an object,
    // but a script setting the view does not cancel it.
    const store = createGroupStore();
    store.join("g", () => {});
    store.setView("g", { yaw: 10 });
    assert.equal(store.get("g").touched, false);
    store.setView("g", { yaw: 20 }, null, true);
    assert.equal(store.get("g").touched, true);
  });
});

describe("pc-view colours and frames", () => {
  test("ramps start and end on their stops, and diverging zero sits on the neutral middle", () => {
    // The legend's ends mean what the points show: lowest and highest values get the
    // end colours, and "no evidence" is the neutral colour, not a faint "for" or "against".
    assert.deepEqual(rampColour(colours.scalar, 0), colours.scalar[0]);
    assert.deepEqual(rampColour(colours.scalar, 1), colours.scalar[2]);
    assert.equal(rampStep("scalar", 0), 0);
    assert.equal(rampStep("scalar", 255), RAMP_STEPS - 1);
    assert.equal(rampStep("diverging", -127), 0);
    assert.equal(rampStep("diverging", 127), RAMP_STEPS - 1);
    const middle = rampColour(colours.diverging, rampStep("diverging", 0) / (RAMP_STEPS - 1));
    assert.ok(
      middle.every((value, index) => Math.abs(value - colours.diverging[1][index]) <= 8),
      String(middle),
    );
  });

  test("background points get a second cue besides colour", () => {
    // Colour is never the only cue: background points are muted (drawn smaller and fainter),
    // and the legend says so, while object points take the first palette colour.
    const channel = { kind: "category", labels: ["object", "background"] };
    const styled = colourPoints(channel, Uint8Array.from([0, 1, 0]), colours);
    assert.deepEqual([...styled.muted], [0, 1, 0]);
    assert.deepEqual(styled.palette[styled.index[0]], colours.category[0]);
    assert.deepEqual(styled.palette[styled.index[1]], colours.muted);
    const legend = legendFor(channel, colours);
    assert.deepEqual(
      legend.swatches.map((swatch) => swatch.muted),
      [false, true],
    );
  });

  test("a step slider picks a frame, clamped to the frames the channel has", () => {
    // A slider in a post may send any value; the viewer shows the nearest real step and says which.
    const channel = { name: "attention", title: "Attention", frames: [[0], [1], [2], [3], [4], [5]] };
    assert.equal(pickFrame(channel, "3"), 3);
    assert.equal(pickFrame(channel, 9), 5);
    assert.equal(pickFrame(channel, -2), 0);
    assert.equal(pickFrame(channel, "not a number"), 0);
    assert.equal(legendCaption(channel, 3), "Attention \u00b7 step 4 of 6");
    assert.equal(legendCaption({ ...channel, frames: [[0]] }, 0), "Attention");
  });
});

describe("pc-view on the pages", () => {
  const pages = [
    ...listPages().map((page) => ({ name: page, document: readPage(page) })),
    { name: "tools/pc-view-demo/index.html", document: parse(readFileSync(demoPath, "utf8")) },
  ].filter(({ document }) => document.querySelector("pc-view"));

  test("every viewer has a still twin, a name and a caption", () => {
    // Without JavaScript, before loading, or when the bundle fails, the reader still sees the
    // object as an image with alt text, and the figure's caption describes it.
    assert.ok(pages.length > 0, "the QA page uses the viewer");
    for (const { name, document } of pages) {
      for (const viewer of document.querySelectorAll("pc-view")) {
        const where = `${name}: ${viewer.getAttribute("src")}`;
        const still = viewer.querySelector("img");
        assert.ok(still?.getAttribute("alt")?.trim(), `${where} has a still image with alt text`);
        assert.ok(viewer.getAttribute("label")?.trim(), `${where} has a label`);
        // A viewer may sit in a stage inside its figure, laid over a drawing (part 2's opening).
        const figure = viewer.closest("figure");
        assert.ok(figure, `${where} sits in a figure`);
        assert.ok(figure.querySelector("figcaption")?.text.trim(), `${where} has a caption`);
      }
    }
  });

  test("pages with a viewer keep the posts' content security policy", () => {
    // The viewer runs without inline code or other origins, so it works under the same policy
    // as the posts, which loads nothing from elsewhere.
    for (const { name, document } of pages) {
      const policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]');
      assert.equal(policy?.getAttribute("content"), "default-src 'self'; connect-src 'self'", name);
    }
  });
});
