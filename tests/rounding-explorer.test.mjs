/**
 * The rounding explorer of the "Model quantization" post: moving the slider redraws the weights and
 * the accuracy at that number of bits, with the same numbers as the table under it, which stands in
 * for the explorer without JavaScript.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { parse } from "node-html-parser";
import { POST_QUANTIZATION } from "../tools/blog-figures/build.mjs";
import { readPage, siteRoot } from "./site-files.mjs";

const load = (file) => import(pathToFileURL(path.join(siteRoot, "assets/js/rounding-explorer", file)).href);
const { rounding } = await load("data.js");
const { accuracyDrawing, readout, weightsDrawing } = await load("draw.js");
const page = readPage(`${POST_QUANTIZATION}/index.html`);
const explorer = page.querySelector(".rounding-explorer");
const slider = explorer.querySelector("input[type='range']");
const squash = (text) => text.replace(/\s+/g, " ").trim();
const sum = (counts) => counts.reduce((total, count) => total + count, 0);

/** The table under the explorer: bits, file, plain and GPTQ scores, one row per width. */
const rows = explorer.nextElementSibling
  .querySelectorAll("tbody tr")
  .map((row) => row.querySelectorAll("th, td").map((cell) => squash(cell.text)));

/** Just enough of a browser element for the explorer's script to fill. */
function fakeElement(value) {
  const attributes = {};
  return { value, attributes, setAttribute: (name, text) => (attributes[name] = text) };
}

describe("the rounding explorer", () => {
  test("without JavaScript the table stands in for it", () => {
    // The empty drawings stay hidden until the script fills them, and the table follows right after.
    assert.ok(explorer.hasAttribute("hidden"));
    assert.ok(explorer.nextElementSibling.matches("details.table-view"));
    assert.equal(rows.length, rounding.widths.length);
  });

  test("the slider reaches every width of the table, and only those", () => {
    // Each stop of the slider is one row of the table; none is empty.
    assert.equal(Number(slider.getAttribute("min")), 0);
    assert.equal(Number(slider.getAttribute("max")), rounding.widths.length - 1);
    assert.equal(Number(slider.getAttribute("step")), 1);
    assert.ok(slider.getAttribute("aria-label"), "the slider has a name");
  });

  test("at every width the explorer says what the table says", () => {
    // The file size and the scores a reader gets from the slider are those of the table.
    rounding.widths.forEach(({ bits }, index) => {
      const [width, file, plain, gptq] = rows[index];
      const line = readout(rounding, index);
      assert.equal(width, String(bits));
      assert.ok(line.includes(file), `${bits} bits: ${file}`);
      assert.ok(line.includes(`${plain} right`), `${bits} bits: ${plain}`);
      assert.equal(line.includes("GPTQ"), gptq !== "", `${bits} bits: GPTQ only where it was run`);
      if (gptq) assert.ok(line.includes(`${gptq} with GPTQ`), `${bits} bits: ${gptq}`);
    });
  });

  test("rounding moves weights to the few values allowed and loses none", () => {
    // The bars are the same weights at every width, on no more values than the line announces.
    const total = sum(rounding.counts);
    rounding.widths.forEach(({ bits, values, counts }, index) => {
      if (!values) return;
      assert.equal(sum(counts), total, `${bits} bits keeps every weight`);
      const allowed = Number(/(\d+) values per output/.exec(readout(rounding, index))[1]);
      assert.ok(values.length <= allowed && allowed <= 2 ** bits, `${bits} bits`);
      const bars = parse(weightsDrawing(rounding, index)).querySelectorAll("rect");
      assert.equal(bars.length, values.length, `${bits} bits: one bar per value left`);
    });
  });

  test("the accuracy drawing marks the chosen width, with GPTQ only where it was run", () => {
    // A reader sees which point of the curves the slider is on.
    rounding.widths.forEach(({ bits, gptq }, index) => {
      const drawing = parse(accuracyDrawing(rounding, index));
      const chosen = drawing.querySelectorAll("text.middle.strong").map((tick) => tick.text);
      assert.deepEqual(chosen, [String(bits)]);
      assert.equal(drawing.querySelectorAll("circle").length, gptq === undefined ? 1 : 2, `${bits} bits`);
    });
  });

  test("the script shows the explorer at the slider's width and follows the slider", async () => {
    // The page opens on 3 bits, where the two ways of rounding part; moving the slider updates the
    // drawings, the sentence and what a screen reader hears.
    const range = fakeElement(slider.getAttribute("value"));
    const [width, line, weights, accuracy] = Array.from({ length: 4 }, () => fakeElement());
    const listeners = {};
    const root = {
      hidden: true,
      querySelector: (selector) =>
        ({ "input[type='range']": range, ".rounding-width": width, ".rounding-readout": line })[selector],
      querySelectorAll: () => [weights, accuracy],
      addEventListener: (type, listener) => (listeners[type] = listener),
    };
    globalThis.document = { querySelectorAll: () => [root] };
    try {
      await load("rounding-explorer.js");
    } finally {
      delete globalThis.document;
    }
    assert.equal(root.hidden, false);
    assert.equal(width.textContent, "3 bits");
    const before = [weights.innerHTML, accuracy.innerHTML, line.textContent];

    range.value = "6";
    listeners.input();
    assert.equal(width.textContent, "2 bits");
    assert.equal(range.attributes["aria-valuetext"], "2 bits");
    assert.match(line.textContent, /^2 bits: 4 values per output/);
    [weights.innerHTML, accuracy.innerHTML, line.textContent].forEach((now, index) =>
      assert.notEqual(now, before[index]),
    );
  });
});
