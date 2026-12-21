/**
 * The opening figure of part 1: a made-up chair to turn, the classifier, and the 15 class names
 * with the answer lit. Its 3D bundle reads the chair from the top down, once, when the page
 * opens (`site/assets/js/opening-scan.js`); readers who ask for less motion see it read at once.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { buildOpeningBundle, OPENING_BUNDLE, POST } from "../tools/blog-figures/build.mjs";
import { readPage, siteRoot } from "./site-files.mjs";

const { decode } = await import(pathToFileURL(path.join(siteRoot, "assets/js/pc-view/decode.js")).href);
const { playScan } = await import(pathToFileURL(path.join(siteRoot, "assets/js/opening-scan.js")).href);

const figure = readPage(`${POST}/index.html`).querySelector(".hero figure.opening-figure");
const served = readFileSync(path.join(siteRoot, OPENING_BUNDLE));
const bundle = decode(served.buffer.slice(served.byteOffset, served.byteOffset + served.length));

/** A stand-in for the figure and its viewer: attributes, data, one listener per event. */
function fakeFigure(frames) {
  const attributes = { frame: String(frames - 1) };
  const listeners = {};
  const viewer = {
    frames,
    setAttribute: (name, value) => (attributes[name] = value),
    addEventListener: (name, listener) => (listeners[name] = listener),
  };
  return { attributes, listeners, figure: { dataset: {}, querySelector: () => viewer } };
}

/** Timers run by hand: tick() fires the interval once, timeout() fires the fallback. */
function fakeTimers() {
  const clock = { interval: null, timeout: null, stopped: false };
  return {
    clock,
    timers: {
      every: (callback) => (clock.interval = callback),
      stop: () => (clock.stopped = true),
      later: (callback) => (clock.timeout = callback),
    },
  };
}

describe("part 1's opening figure", () => {
  test("a chair to turn goes in, and the answer chair is lit among the 15 classes", () => {
    // The task in one picture: the reader can drag the point cloud, and sees the one name that
    // comes out of the 15 the classifier knows.
    const viewer = figure.querySelector("pc-view");
    assert.equal(viewer.parentNode, figure);
    assert.equal(viewer.getAttribute("src"), "bundles/opening/chair.pcv");
    const names = figure.querySelectorAll(".opening-classes li").map((item) => item.text.trim());
    assert.equal(names.length, 15);
    assert.deepEqual(
      figure.querySelectorAll(".opening-answer").map((item) => item.text.trim()),
      ["chair"],
    );
    assert.ok(figure.querySelector(".opening-model").text.includes("classifier"));
  });

  test("the scan reads the chair from the top down, and the page opens on the read chair", () => {
    // Frame by frame, more of the chair is read and nothing read is lost; the first frame shows
    // none of it and the last all of it, and that last frame is the one the markup asks for, so
    // a reader without the script, or who asks for less motion, sees the whole chair.
    const scan = bundle.channels.find((channel) => channel.name === "scan");
    const floor = Array.from(scan.frames[0], (_, point) => scan.frames.at(-1)[point] === 1);
    const read = scan.frames.map((frame) => frame.filter((value) => value === 0).length);
    assert.equal(read[0], 0);
    assert.equal(read.at(-1), floor.filter((isFloor) => !isFloor).length);
    for (let step = 1; step < read.length; step++) assert.ok(read[step] >= read[step - 1], `frame ${step}`);
    const height = (point) => bundle.positions[3 * point + 2];
    for (const frame of scan.frames) {
      const lowestRead = Math.min(...[...frame.keys()].filter((point) => frame[point] === 0).map(height));
      const highestUnread = Math.max(
        ...[...frame.keys()].filter((point) => frame[point] === 1 && !floor[point]).map(height),
      );
      assert.ok(!(highestUnread > lowestRead), "every point read sits above every point not yet read");
    }
    assert.equal(Number(figure.querySelector("pc-view").getAttribute("frame")), scan.frames.length - 1);
  });

  test("the chair's bundle is rebuilt byte for byte from the explorer's synthetic chair", () => {
    // The 3D chair is the post's made-up chair, never a scan: tools/blog-figures/build.mjs
    // writes the served file from the committed synthetic bundle.
    assert.deepEqual(served, buildOpeningBundle());
    assert.deepEqual(bundle.meta, { class: "chair" });
  });

  test("the scan plays once on load, then the answer lights up and everything rests", () => {
    // The page's one moment of motion: the viewer opens on the empty scan, steps through every
    // frame once, then the answer is lit and no timer keeps running.
    const { attributes, listeners, figure: fake } = fakeFigure(10);
    const { clock, timers } = fakeTimers();
    assert.equal(playScan(fake, { reduceMotion: false, ...timers }), true);
    assert.equal(fake.dataset.scan, "running");
    assert.equal(attributes.frame, "0");
    listeners["pcview-ready"]();
    const shown = [];
    while (!clock.stopped) {
      clock.interval();
      shown.push(Number(attributes.frame));
    }
    assert.deepEqual(shown, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.equal(fake.dataset.scan, "done");
  });

  test("with less motion asked for, nothing moves and the answer is lit from the start", () => {
    // A reader who turns motion off gets the finished picture: the markup's last frame and the
    // lit answer, untouched.
    const { attributes, figure: fake } = fakeFigure(10);
    const { clock, timers } = fakeTimers();
    assert.equal(playScan(fake, { reduceMotion: true, ...timers }), false);
    assert.equal(fake.dataset.scan, undefined);
    assert.equal(attributes.frame, "9");
    assert.equal(clock.timeout, null);
  });

  test("if the chair never loads, the answer still lights up", () => {
    // A failed download leaves the still picture; the answer must not stay unlit with it.
    const { figure: fake } = fakeFigure(10);
    const { clock, timers } = fakeTimers();
    playScan(fake, { reduceMotion: false, ...timers });
    clock.timeout();
    assert.equal(fake.dataset.scan, "done");
  });
});
