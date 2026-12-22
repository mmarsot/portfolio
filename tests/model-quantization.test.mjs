/**
 * Checks of the "Model quantization" post: its figures are what the generator draws from the
 * committed inputs, its numbers agree with those figures, and it shows no point of a real scan.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import {
  buildQuantizationFigures,
  FIGURES_QUANTIZATION,
  POST_QUANTIZATION,
} from "../tools/blog-figures/build.mjs";
import { listSiteFiles, readPage, siteRoot } from "./site-files.mjs";

const document = readPage(`${POST_QUANTIZATION}/index.html`);
const inputs = JSON.parse(
  readFileSync(new URL("../tools/blog-figures/quantization-inputs.json", import.meta.url), "utf8"),
);
const squash = (text) => text.replace(/\s+/g, " ").trim();
/** Every place the page states one of the study's numbers, as text. */
const stated = (id) => document.querySelectorAll(`[data-r='${id}']`).map((span) => squash(span.text));
const altOf = (name) => document.querySelector(`img[src$='/${name}']`).getAttribute("alt");
const megabytes = (size) => `${size < 10 ? size.toFixed(2) : size.toFixed(1)} MB`;
const share = (value) => `${value.toFixed(1)} %`;
const signed = (value) =>
  value === 0 ? "0.0" : `${value < 0 ? "\u2212" : "+"}${Math.abs(value).toFixed(1)}`;

/** Fails unless the page states the number at least once, and the same way everywhere. */
function assertStated(id, expected) {
  const found = stated(id);
  assert.ok(found.length > 0, `the page states ${id}`);
  for (const text of found) assert.equal(text, expected, id);
}

describe("the model quantization post", () => {
  test("the figures are rebuilt byte for byte from the committed inputs", () => {
    // A figure's numbers come from the committed inputs, never from a hand edit.
    const built = buildQuantizationFigures();
    const served = listSiteFiles(FIGURES_QUANTIZATION).map((file) => path.posix.basename(file));
    assert.deepEqual(served.sort(), Object.keys(built).sort());
    for (const [name, svg] of Object.entries(built)) {
      assert.equal(readFileSync(path.join(siteRoot, FIGURES_QUANTIZATION, name), "utf8"), svg, name);
    }
  });

  test("the post shows every figure once, and opens on the file before and after", () => {
    // The first thing under the title is the result, as a picture; no figure is built and left unused.
    const shown = document
      .querySelectorAll("figure img")
      .map((image) => path.posix.basename(image.getAttribute("src")));
    assert.deepEqual([...shown].sort(), Object.keys(buildQuantizationFigures()).sort());
    const opening = document.querySelector(".hero > h1").nextElementSibling;
    assert.ok(opening.querySelector("img[src$='/file-to-scale.svg']"));
  });

  test("the sizes and scores in the text are those of the figures", () => {
    // A reader who compares a sentence with the picture beside it finds the same number.
    const [original, fourBits] = inputs.steps;
    const final = inputs.steps.at(-1);
    assertStated("quant-uniform-32-size", megabytes(original.size));
    assertStated("quant-uniform-32-acc", share(original.right));
    assertStated("quant-uniform-4-size", megabytes(fourBits.size));
    assertStated("quant-aware-4-acc", share(fourBits.right));
    assertStated("quant-final-size", megabytes(final.size));
    assertStated("quant-final-acc", share(final.right));
    const { conv, attn, mlp } = inputs.layers;
    assertStated("quant-layer-conv-stage-4-size", megabytes(conv[4].size));
    assertStated("quant-layer-conv-stage-4-removed-validation-change", signed(conv[4].removed));
    assertStated("quant-layer-conv-stage-3-size", megabytes(conv[3].size));
    assertStated("quant-layer-conv-stage-3-removed-validation-change", signed(conv[3].removed));
    assertStated("quant-layer-conv-stage-3-2-bits-validation-change", signed(conv[3].twoBits));
    assertStated("quant-layer-attn-stage-3-2-bits-validation-change", signed(attn[3].twoBits));
    assertStated("quant-layer-mlp-stage-3-2-bits-validation-change", signed(mlp[3].twoBits));
  });

  test("a reader who cannot see the figures gets their numbers from the alt text", () => {
    // These figures have no table view, so the alt text must carry every number they draw.
    const steps = altOf("recipe-steps.svg");
    for (const { name, size, right } of inputs.steps) {
      assert.ok(steps.includes(`${name}: ${megabytes(size)}, ${share(right)}`), name);
    }
    const grid = altOf("layer-grid.svg");
    const kinds = { conv: "position convolutions", attn: "attention", mlp: "dense layers" };
    for (const [key, kind] of Object.entries(kinds)) {
      const rows = {
        "Size in the 4-bit file, MB": ({ size }) => size.toFixed(2),
        "Removed: change in points": ({ removed }) => signed(removed),
        "At 2 bits: change in points": ({ twoBits }) => signed(twoBits),
      };
      for (const [title, read] of Object.entries(rows)) {
        const row = `${title}, ${kind}, stages 0 to 4: ${inputs.layers[key].map(read).join(", ")}.`;
        assert.ok(grid.includes(row), row);
      }
    }
    const opening = altOf("file-to-scale.svg");
    for (const { size, right } of [inputs.steps[0], inputs.steps.at(-1)]) {
      assert.ok(opening.includes(megabytes(size)) && opening.includes(share(right)));
    }
  });

  test("the post shows no point of a scan, as it says", () => {
    // The page promises weights, sizes and scores only: no point-cloud viewer, render or bundle.
    assert.match(squash(document.querySelector("#references").text), /never a point of a scan/);
    assert.equal(document.querySelector("pc-view"), null);
    assert.deepEqual(listSiteFiles(POST_QUANTIZATION), [`${POST_QUANTIZATION}/index.html`]);
  });
});
