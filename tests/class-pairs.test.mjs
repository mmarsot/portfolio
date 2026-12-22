/**
 * Part 3's class-pair figure: for any two classes the menus offer, the six viewers show three
 * objects of each class, all coloured on the same line from the "From" average (purple) to the
 * "To" average (orange); the two menus never hold the same class; the legend names the pair; and
 * without JavaScript the figure shows the menus' default pair.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { POST_3 } from "../tools/blog-figures/part-3.mjs";
import { readPage, siteRoot } from "./site-files.mjs";

const { bundlesByClass, cellsFor, legendText, settlePair } = await import(
  pathToFileURL(path.join(siteRoot, "assets/js/class-pairs/pairs.js")).href
);
const document = readPage(`${POST_3}/index.html`);
const figure = document.querySelector(".pair-figure");
const listPath = path.join(siteRoot, POST_3, figure.getAttribute("data-pairs"));
const list = JSON.parse(readFileSync(listPath, "utf8"));
const byClass = bundlesByClass(list);
const folder = path.posix.dirname(figure.getAttribute("data-pairs")) + "/";
const menuClasses = (side) =>
  figure.querySelectorAll(`.pair-${side}-menu option`).map((o) => o.getAttribute("value"));
const squash = (text) => text.replace(/\s+/g, " ").trim();

/** The channel names a pcv bundle holds, read from its header. */
function channelsOf(src) {
  const bytes = readFileSync(path.join(siteRoot, POST_3, src));
  const length = bytes.readUInt32LE(8);
  return JSON.parse(bytes.subarray(12, 12 + length).toString("utf8")).channels.map((c) => c.name);
}

describe("part 3's class-pair figure", () => {
  test("every pair of classes the menus offer shows three objects of each, coloured on that pair's line", () => {
    // A reader may pick any two classes: each choice must load six existing bundles, the "From"
    // objects reading the line towards "To" as stored and the "To" objects the same line reversed.
    const classes = menuClasses("from");
    assert.deepEqual([...classes].sort(), [...list.classes].sort(), "the menus list the 15 classes");
    assert.deepEqual(menuClasses("to"), classes);
    for (const from of classes) {
      for (const to of classes.filter((other) => other !== from)) {
        const cells = cellsFor(from, to, byClass, folder);
        assert.equal(cells.length, 6, `${from} to ${to}`);
        cells.forEach((cell, index) => {
          const left = index % 2 === 0;
          assert.equal(cell.className, left ? from : to);
          assert.equal(cell.flip, !left, "the right column reads the line from its other end");
          assert.equal(cell.channel, `to-${left ? to : from}`);
          assert.ok(channelsOf(cell.src).includes(cell.channel), `${cell.src} holds ${cell.channel}`);
        });
        assert.equal(new Set(cells.map((cell) => cell.src)).size, 6, "six different objects");
      }
    }
  });

  test("without JavaScript the figure shows the menus' default pair, chair and table, as stills", () => {
    // The markup is what a reader sees before the module starts: it must be the pair the menus
    // name, with the right column's palette reversed, and the menus hidden until they work.
    const from = figure.querySelector(".pair-from-menu option[selected]").getAttribute("value");
    const to = figure.querySelector(".pair-to-menu option[selected]").getAttribute("value");
    assert.deepEqual([from, to], ["chair", "table"]);
    assert.ok(figure.querySelector(".pair-controls").hasAttribute("hidden"));
    const cells = figure.querySelectorAll(".pair-grid > .view-cell");
    const wanted = cellsFor(from, to, byClass, folder);
    assert.equal(cells.length, wanted.length);
    cells.forEach((cell, index) => {
      const viewer = cell.querySelector("pc-view");
      assert.equal(viewer.getAttribute("src"), wanted[index].src);
      assert.equal(viewer.getAttribute("channel"), wanted[index].channel);
      assert.equal(viewer.getAttribute("label"), wanted[index].label);
      assert.equal(viewer.getAttribute("group"), "pairs", "the six turn together");
      assert.equal(cell.classList.contains("pair-flip"), wanted[index].flip);
      assert.equal(cell.querySelector(".view-label"), null, "the menus and the legend name the classes");
      const still = viewer.querySelector("img").getAttribute("src");
      assert.equal(path.posix.basename(still, ".webp"), path.posix.basename(wanted[index].src, ".pcv"));
    });
    assert.equal(squash(figure.querySelector(".pair-legend").text), legendText(from, to));
  });

  test("the two menus never hold the same class: the other menu moves on to the next class", () => {
    // Colouring objects between a class and itself has no line to read; the visitor's own choice
    // is kept and the other side gives way, wrapping at the end of the list.
    const classes = ["bag", "bed", "chair", "table"];
    assert.deepEqual(settlePair({ from: "table", to: "table" }, "from", classes), {
      from: "table",
      to: "bag",
    });
    assert.deepEqual(settlePair({ from: "bed", to: "bed" }, "to", classes), { from: "chair", to: "bed" });
    assert.deepEqual(settlePair({ from: "bag", to: "chair" }, "from", classes), { from: "bag", to: "chair" });
  });

  test("the legend names the pair, purple for the From class and orange for the To class", () => {
    // One line under the figure is the whole reading key, so it must follow the menus.
    assert.equal(
      legendText("sink", "toilet"),
      "Each point is coloured by where its row sits between the average sink (purple) and the average toilet (orange), at the end of stage 3.",
    );
  });
});
