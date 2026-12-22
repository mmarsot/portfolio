/**
 * Part 3's swap player: for any region a reader picks, the four viewers show that region before
 * and after its switch in each order, the lines under them give the true scores and jump, either
 * panel's axis or a click in either plot picks a region and moves both axes to it, and without
 * JavaScript the figure shows the default region the static chart highlights.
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
const { nearestStep, panelFrame, sliderPlacement, stepSegment } = await load("layout.js");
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

  test("either axis picks a region and moves the other axis to that region's step", () => {
    // Each panel's x-axis is a slider over its own order. Whichever thumb the reader moves, both
    // panels then show one region: the moved thumb stays where it was put, the other goes to the
    // step at which its order switches that same region, and moving that one back returns it.
    for (const [order, other] of [
      ["first", "second"],
      ["second", "first"],
    ]) {
      for (const value of steps) {
        const place = placeOf(data, firstStepOf(data, order, value));
        assert.equal(place[order], value, `${order} ${value}: the moved thumb stays`);
        assert.equal(data.steps[order][value - 1], place.region, "the region that order switches there");
        assert.equal(data.steps[other][place[other] - 1], place.region, "the other thumb on the same region");
        assert.deepEqual(placeOf(data, firstStepOf(data, other, place[other])), place, "and back");
      }
    }
  });

  test("a click in either panel picks that panel's nearest step", () => {
    // A reader clicks or taps a step of a panel's line: that order's step is picked, whatever the
    // other panel draws; a click below the plot, on the axis, picks nothing (the slider owns it).
    const at = panelFrame();
    let checked = 0;
    for (const order of ["first", "second"]) {
      const scores = data.tracks[order];
      for (const step of steps) {
        const { x, y1, y2 } = stepSegment(scores, step, at);
        assert.equal(nearestStep(scores, at, x + 1, (y1 + y2) / 2), step, `${order} ${step}`);
        checked += 1;
      }
      assert.equal(nearestStep(scores, at, 200, at.height + 20), null);
      assert.equal(nearestStep(scores, at, 2, 100), null, "beside the plot");
    }
    assert.equal(checked, 2 * steps.length);
  });

  test("each slider's thumb sits under its panel's step, as the stylesheet places the track", () => {
    // The thumb is the highlight's handle: the stylesheet sizes each slider so that its thumb's
    // centre is at the plot's x of the picked step, from layout.js's numbers.
    const css = readFileSync(path.join(siteRoot, "assets/css/swap-player.css"), "utf8");
    const { start, span } = sliderPlacement();
    const read = (name) => Number(new RegExp(`--swap-axis-${name}: ([\\d.]+)%`).exec(css)?.[1]);
    assert.ok(Math.abs(read("start") - start) < 1e-3, `start ${read("start")} against ${start}`);
    assert.ok(Math.abs(read("span") - span) < 1e-3, `span ${read("span")} against ${span}`);
    const at = panelFrame();
    assert.ok(Math.abs((start / 100) * at.width - at.x(1)) < 1e-9);
  });

  test("without JavaScript the figure shows the default region, the one the static chart highlights", () => {
    // The markup is what a reader sees before the module starts: the static chart drawn for the
    // default region, the four stills and the three lines of that region, with both axes' sliders
    // set to it and hidden until they work.
    const step = data.default_step;
    const place = placeOf(data, step);
    assert.ok(figure.querySelector(".swap-panels").hasAttribute("hidden"));
    for (const order of ["first", "second"]) {
      const axis = figure.querySelector(
        `.swap-panel[data-order='${order}'] > .swap-axis[data-order='${order}']`,
      );
      assert.equal(Number(axis.getAttribute("value")), place[order], `${order} axis`);
      assert.equal(axis.getAttribute("aria-label"), `Step in the ${order} order`);
      assert.equal(axis.getAttribute("aria-valuetext"), stepText(data, step));
      assert.deepEqual([axis.getAttribute("min"), axis.getAttribute("max")], ["1", String(data.regions)]);
    }
    const chart = readFileSync(
      path.join(siteRoot, POST_3, figure.querySelector(".swap-chart img").getAttribute("src")),
      "utf8",
    );
    const at = panelFrame();
    const thumbs = [...chart.matchAll(/<circle cx="([\d.]+)" cy="[\d.]+" r="9"/g)].map((match) =>
      Number(match[1]),
    );
    assert.deepEqual(
      thumbs,
      [at.x(place.first), at.x(place.second)].map((x) => Number(x.toFixed(1))),
      "its thumbs",
    );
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
