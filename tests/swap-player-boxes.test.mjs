/**
 * Part 3's swap player, its boxes: beside each row of viewers the region's jump in that order, and
 * at the end of the strip of its 64 jumps its credit, each a number on a colour of the page's
 * credit ramp. The scale
 * is fixed for the pair, so colours compare across rows and regions; every colour keeps its number
 * readable; and without JavaScript the boxes show the default region.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { POST_3 } from "../tools/blog-figures/part-3.mjs";
import { readPage, siteRoot } from "./site-files.mjs";

const load = (file) => import(pathToFileURL(path.join(siteRoot, "assets/js", file)).href);
const { LEVELS, announcement, boxesFor, jumpLimit, levelOf } = await load("swap-player/boxes.js");
const { creditLine, placeOf, rowLine } = await load("swap-player/selection.js");
const { parseColour, rampColour } = await load("pc-view/colour.js");
const { stripFrame } = await load("swap-player/layout.js");
const { stripScene } = await load("swap-player/scene.js");
const document = readPage(`${POST_3}/index.html`);
const figure = document.querySelector(".swap-player");
const data = JSON.parse(readFileSync(path.join(siteRoot, POST_3, figure.getAttribute("data-swap")), "utf8"));
const steps = Array.from({ length: data.steps.first.length }, (_, index) => index + 1);
const number = (text) => Number(text.replace("\u2212", "-"));
const squash = (text) => text.replace(/\s+/g, " ").trim();
const css = (name) => readFileSync(path.join(siteRoot, "assets/css", name), "utf8");

/** A stylesheet's light rules and its dark-scheme rules, as two texts. */
function themes(text) {
  const at = text.indexOf("@media (prefers-color-scheme: dark)");
  return { light: text.slice(0, at), dark: text.slice(at) };
}

/** WCAG contrast of two [r, g, b] colours. */
function contrast(a, b) {
  const luminance = (rgb) => {
    const [r, g, b2] = rgb.map((value) => {
      const c = value / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b2;
  };
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

describe("part 3's swap player boxes", () => {
  test("the credit's strip draws the region's 64 jumps, the two shown orders in the accent, and their mean", () => {
    // The strip sits in front of the credit's box: its dots are the jumps whose mean the box gives,
    // the two accent dots are the two rows' jumps above it, and the dashed line is at the mean.
    for (const width of [272, 524]) {
      const at = stripFrame(data, width);
      for (const step of steps) {
        const { region } = placeOf(data, step);
        const marks = stripScene(data, step, width);
        const dots = marks.filter(({ role }) => role === "swap-jump" || role === "swap-own-jump");
        assert.equal(dots.length, data.orders);
        const own = dots
          .filter(({ role }) => role === "swap-own-jump")
          .map(({ attributes }) => attributes.cx);
        assert.deepEqual(own.sort(), [0, 1].map((index) => at.jumpX(data.jumps[region][index])).sort());
        const [mean] = marks.filter(({ role }) => role === "swap-mean");
        assert.ok(Math.abs(mean.attributes.x1 - at.jumpX(data.credit[region])) < 1e-9);
        for (const { attributes } of dots) {
          assert.ok(Math.abs(attributes.cy - at.middle) <= at.half, "inside the band the box is centred on");
        }
      }
    }
  });

  test("the scale is symmetric about zero, never decreasing, and fixed by the pair's largest jump", () => {
    // One colour means one amount everywhere: the limit is the largest jump or credit of any region
    // in any order, rounded up; a larger value is a darker level, and minus mirrors plus.
    const largest = Math.max(...data.jumps.flat().map(Math.abs), ...data.credit.map(Math.abs));
    const limit = jumpLimit(data);
    assert.ok(Number.isInteger(limit) && limit >= largest && limit - largest < 1, `limit ${limit}`);
    assert.equal(levelOf(0, limit), 0);
    assert.equal(levelOf(limit, limit), LEVELS);
    let previous = -LEVELS;
    for (let value = -limit; value <= limit; value += limit / 500) {
      const level = levelOf(value, limit);
      assert.ok(level >= previous, `${value}`);
      assert.equal(levelOf(-value, limit), -level || 0, `${value} mirrors`);
      previous = level;
    }
  });

  test("the boxes give each order's jump and the mean of the region's 64 jumps", () => {
    // The boxes hold the figure's numbers: the region's own jump in each row's order, and its
    // credit, the mean of its jumps over all orders.
    for (const step of steps) {
      const { region } = placeOf(data, step);
      const [first, second, credit] = boxesFor(data, step);
      // Within rounding: a jump of zero may print as 0.00 whatever the sign of the zero.
      assert.ok(Math.abs(number(first.text) - data.jumps[region][0]) < 1e-9, first.text);
      assert.ok(Math.abs(number(second.text) - data.jumps[region][1]) < 1e-9, second.text);
      const jumps = data.jumps[region];
      assert.equal(jumps.length, data.orders);
      const mean = jumps.reduce((sum, value) => sum + value, 0) / jumps.length;
      assert.ok(Math.abs(number(credit.text) - mean) <= 0.015, `step ${step}`);
      assert.match(first.text, /^[+\u2212]\d+\.\d\d$/, "a jump has its sign");
      assert.deepEqual(
        [first, second, credit].map(({ label }) => label),
        ["jump", "jump", "credit"],
      );
      const spoken = announcement(data, step);
      for (const box of [first, second, credit]) assert.ok(spoken.includes(box.text), spoken);
    }
  });

  test("every level is the credit ramp's colour there, with ink that reads at 4.5:1 in both themes", () => {
    // The boxes use the page's diverging credit ramp, sampled evenly from -LEVELS to LEVELS, and
    // their numbers must stay readable on every colour, light page or dark.
    const palette = themes(css("pc-view-palette.css"));
    const boxes = themes(css("swap-player-boxes.css"));
    for (const scheme of ["light", "dark"]) {
      const stops = [1, 2, 3, 4, 5].map((index) =>
        parseColour(new RegExp(`--pcv-diverging-${index}: (#[0-9a-f]{6})`).exec(palette[scheme])[1]),
      );
      const white = /((?:\.swap-box\[data-level="-?\d+"\],?\s*)+)\{\s*--swap-box-ink: #ffffff;/.exec(
        boxes[scheme],
      )[1];
      for (let level = -LEVELS; level <= LEVELS; level += 1) {
        const fill = new RegExp(`\\[data-level="${level}"\\] \\{\\s*--swap-box-fill: (#[0-9a-f]{6});`).exec(
          boxes[scheme],
        )?.[1];
        assert.ok(fill, `${scheme} ${level} has a fill`);
        assert.deepEqual(
          parseColour(fill),
          rampColour(stops, (level / LEVELS + 1) / 2),
          `${scheme} ${level}`,
        );
        const ink = white.includes(`[data-level="${level}"]`) ? [255, 255, 255] : [0, 0, 0];
        const ratio = contrast(parseColour(fill), ink);
        assert.ok(ratio >= 4.5, `${scheme} ${level}: ${ratio.toFixed(2)}`);
      }
    }
  });

  test("without JavaScript the boxes and lines show the default region, and one line speaks", () => {
    // The markup is the module's output for the default region: the same numbers, labels and
    // colour levels. Only one hidden line is a live region, so a selection is read out once.
    const step = data.default_step;
    const boxes = boxesFor(data, step);
    for (const [index, key] of ["first", "second", "credit"].entries()) {
      const box = figure.querySelector(`.swap-box[data-box='${key}']`);
      assert.equal(squash(box.querySelector(".swap-box-value").text), boxes[index].text, key);
      assert.equal(squash(box.querySelector(".swap-box-label").text), boxes[index].label, key);
      assert.equal(Number(box.getAttribute("data-level")), boxes[index].level, key);
    }
    for (const order of ["first", "second"]) {
      const row = figure.querySelector(`.swap-box[data-box='${order}']`).parentNode;
      assert.ok(row.classList.contains("swap-row"), "the jump sits in its row of viewers");
      const line = figure.querySelector(`.swap-line[data-order='${order}']`);
      assert.equal(squash(line.text), rowLine(data, step, order));
    }
    // The credit's line, read without its term note (the "?" mark and the definition).
    const credit = figure.querySelector(".swap-credit");
    const note = [".term-mark", ".term-def"].map((selector) => credit.querySelector(selector).text);
    const read = note.reduce((text, part) => text.replace(part, ""), credit.text);
    assert.equal(squash(read).replace(" .", "."), creditLine(data));
    const strip = figure.querySelector(".swap-credit-row > .swap-strip > img");
    assert.equal(
      path.posix.basename(strip.getAttribute("src")),
      "swap-jumps.svg",
      "the default region's strip",
    );
    assert.ok(figure.querySelector(".swap-credit .term #term-order-credit"), "orders, defined on hover");
    const live = figure.querySelectorAll("[aria-live]");
    assert.equal(live.length, 1);
    assert.ok(live[0].classList.contains("swap-announce"));
    assert.deepEqual(
      boxes.map(({ text }) => text),
      ["+0.25", "+1.70", "0.97"],
    );
  });
});
