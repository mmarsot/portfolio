/**
 * Part 3's swap player: for any region a reader picks, the four viewers show that region before
 * and after its switch in each order, the lines under them give the true scores and jump, a click
 * on the chart picks the step it lands on, and without JavaScript the figure shows the default
 * region the static chart draws thick.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { POST_3 } from "../tools/blog-figures/part-3.mjs";
import { readPage, siteRoot } from "./site-files.mjs";

const load = (file) => import(pathToFileURL(path.join(siteRoot, "assets/js/swap-player", file)).href);
const { creditLine, firstStepOf, placeOf, rowLine, stepText, viewersFor } = await load("selection.js");
const { frame, nearestStep, stepSegment } = await load("layout.js");
const document = readPage(`${POST_3}/index.html`);
const figure = document.querySelector(".swap-player");
const dataPath = path.join(siteRoot, POST_3, figure.getAttribute("data-swap"));
const data = JSON.parse(readFileSync(dataPath, "utf8"));
const folder = path.posix.dirname(figure.getAttribute("data-swap")) + "/";
const steps = Array.from({ length: data.steps.first.length }, (_, index) => index + 1);
const squash = (text) => text.replace(/\s+/g, " ").trim();
const number = (text) => Number(text.replace("\u2212", "-"));

/** A bundle's channel table and the values of one frame of one channel, read from its bytes. */
function channelFrame(src, name, frameIndex) {
  const bytes = readFileSync(path.join(siteRoot, POST_3, src));
  const count = bytes.readUInt32LE(4);
  const length = bytes.readUInt32LE(8);
  const { channels } = JSON.parse(bytes.subarray(12, 12 + length).toString("utf8"));
  let offset = 12 + length + (length % 2) + 6 * count;
  for (const channel of channels) {
    const frames = channel.frames ?? 1;
    if (channel.name === name) {
      assert.ok(frameIndex < frames, `${src}: ${name} has frame ${frameIndex}`);
      return {
        channel,
        values: bytes.subarray(offset + frameIndex * count, offset + (frameIndex + 1) * count),
      };
    }
    offset += frames * count;
  }
  assert.fail(`${src} has no ${name} channel`);
}

describe("part 3's swap player", () => {
  test("every region shows four viewers marking that one region, before and after its switch in each order", () => {
    // Whatever region the reader picks, the four bundles exist, the "before" scene is one switch
    // short of the "after" scene, and all four mark the same number of points in the region's
    // colour: the one region, at the table's places before and at the chair's places after.
    for (const step of steps) {
      const viewers = viewersFor(data, step, folder);
      assert.equal(viewers.length, 4);
      const place = placeOf(data, step);
      assert.equal(data.steps.second[place.second - 1], place.region, "the same region in the second order");
      const marked = viewers.map(({ src, channel, frame: shown }, index) => {
        assert.equal(shown, index % 2, "before shows frame 0, after frame 1");
        const { channel: entry, values } = channelFrame(src, channel, shown);
        assert.equal(entry.labels[3], "this region");
        assert.deepEqual(entry.muted, [2], "background stays faint");
        return values.filter((value) => value === 3).length;
      });
      assert.ok(marked[0] > 0, `step ${step}: the region has points`);
      assert.deepEqual(new Set(marked).size, 1, `step ${step}: one region, the same in all four`);
      const switched = viewers.map(({ src }) => Number(/-(\d+)\.pcv$/.exec(src)[1]));
      assert.deepEqual(switched, [place.first - 1, place.first, place.second - 1, place.second]);
    }
  });

  test("each row's line gives the true scores and the region's own jump", () => {
    // The line is the figure's point: "score a → b, jump c". Each number is its own value rounded
    // (scores to one decimal, the jump to two), never adjusted to make the line add up.
    for (const step of steps) {
      const place = placeOf(data, step);
      for (const [index, order] of ["first", "second"].entries()) {
        const line = rowLine(data, step, order);
        const match = /switched (\d+)(?:st|nd|rd|th): score (\S+) → (\S+), jump ([+\u2212]?\d+\.\d\d)$/.exec(
          line,
        );
        assert.ok(match, line);
        const [before, after, jump] = match.slice(2).map(number);
        const at = place[order];
        assert.equal(Number(match[1]), at);
        assert.ok(Math.abs(jump - data.jumps[place.region][index]) < 1e-9, `${line}: the region's jump`);
        assert.ok(Math.abs(before - data.tracks[order][at - 1]) <= 0.05 + 1e-9, line);
        assert.ok(Math.abs(after - data.tracks[order][at]) <= 0.05 + 1e-9, line);
        assert.doesNotMatch(line, /\u22120\.0(?!\d)/, "no minus zero");
        assert.doesNotMatch(line, /-/, "a true minus sign");
      }
    }
  });

  test("the credit line gives the mean of the region's 64 jumps", () => {
    // The figure's point: a region's credit is its mean jump over all orders.
    for (const step of steps) {
      const { region } = placeOf(data, step);
      const jumps = data.jumps[region];
      assert.equal(jumps.length, data.orders);
      const mean = jumps.reduce((sum, value) => sum + value, 0) / jumps.length;
      const shown = number(/: (\S+)\.$/.exec(creditLine(data, step))[1]);
      assert.ok(Math.abs(shown - mean) <= 0.015, `step ${step}: ${shown} against ${mean}`);
    }
  });

  test("a click on the chart picks the nearest step of the nearer line", () => {
    // A reader clicks or taps a step of either line; a click on a second-order step picks that
    // region, which the slider shows at its first-order step; a click off the plot picks nothing.
    const at = frame(data);
    let checked = 0;
    for (const [order, other] of [
      ["first", "second"],
      ["second", "first"],
    ]) {
      for (const step of steps) {
        const { x, y1, y2 } = stepSegment(data.tracks[order], step, at);
        const middle = (y1 + y2) / 2;
        // Both lines step at the same x: where the other line's step covers the same height, or the
        // jump is too small to aim at, either answer is fair.
        const facing = stepSegment(data.tracks[other], step, at);
        const covered =
          middle >= Math.min(facing.y1, facing.y2) - 4 && middle <= Math.max(facing.y1, facing.y2) + 4;
        if (covered || Math.abs(y1 - y2) < 8) continue;
        assert.deepEqual(nearestStep(data.tracks, at, x + 1, middle), { order, step });
        checked += 1;
      }
    }
    assert.ok(checked >= 10, `${checked} steps checked`);
    const hit = { order: "second", step: 2 };
    assert.equal(
      firstStepOf(data, hit.order, hit.step),
      data.default_step,
      "the default region is 2nd in the second order",
    );
    assert.equal(nearestStep(data.tracks, at, 200, at.bottom + 120), null);
  });

  test("without JavaScript the figure shows the default region, the one the static chart draws thick", () => {
    // The markup is what a reader sees before the module starts: the four stills and the three
    // lines of the slider's default, with the controls hidden until they work.
    const step = Number(figure.querySelector(".swap-step").getAttribute("value"));
    assert.equal(step, data.default_step);
    assert.ok(figure.querySelector(".swap-controls").hasAttribute("hidden"));
    assert.equal(figure.querySelector(".swap-step").getAttribute("aria-valuetext"), stepText(data, step));
    const viewers = figure.querySelectorAll(".swap-row > .view-cell > pc-view");
    const wanted = viewersFor(data, step, folder);
    assert.equal(viewers.length, wanted.length);
    viewers.forEach((viewer, index) => {
      assert.equal(viewer.getAttribute("src"), wanted[index].src);
      assert.equal(viewer.getAttribute("channel"), wanted[index].channel);
      assert.equal(Number(viewer.getAttribute("frame")), wanted[index].frame);
      assert.equal(viewer.getAttribute("label"), wanted[index].label);
      assert.equal(viewer.getAttribute("group"), "swap-player", "the four turn together");
      const still = path.posix.basename(viewer.querySelector("img").getAttribute("src"), ".webp");
      const bundle = path.posix.basename(wanted[index].src, ".pcv");
      assert.equal(
        still,
        `${bundle}-${index % 2 === 0 ? "next" : "last"}`,
        "the still shows the same marking",
      );
    });
    for (const order of ["first", "second"]) {
      const line = figure.querySelector(`.swap-line[data-order='${order}']`);
      assert.equal(squash(line.text), rowLine(data, step, order));
      assert.equal(line.getAttribute("aria-live"), "polite");
    }
    assert.equal(squash(figure.querySelector(".swap-credit").text), creditLine(data, step));
    assert.match(squash(figure.querySelector(".swap-line[data-order='first']").text), /jump \+0\.25$/);
    assert.match(squash(figure.querySelector(".swap-line[data-order='second']").text), /jump \+1\.70$/);
  });

  test("the player's data file holds aggregates only", () => {
    // The file is public: scores, the region switched at each step and each region's jumps, and
    // nothing about where any point is.
    assert.deepEqual(Object.keys(data).sort(), [
      "about",
      "credit",
      "default_step",
      "jumps",
      "orders",
      "regions",
      "steps",
      "tracks",
    ]);
    assert.equal(data.jumps.length, data.regions);
    assert.deepEqual(
      [...data.steps.first].sort((a, b) => a - b),
      [...Array(data.regions).keys()],
    );
    assert.deepEqual(
      [...data.steps.second].sort((a, b) => a - b),
      [...Array(data.regions).keys()],
    );
  });
});
