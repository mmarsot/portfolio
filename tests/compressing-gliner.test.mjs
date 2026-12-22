/**
 * Checks of the "Compressing GLiNER" post: its figures are what the generator draws from the
 * committed inputs, its text and alt texts state the same numbers, and its explorer shows that a
 * large number only spoils the numbers that share its scale.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { buildGlinerFigures, FIGURES_GLINER, POST_GLINER } from "../tools/blog-figures/build.mjs";
import { listSiteFiles, readPage, siteRoot } from "./site-files.mjs";

const document = readPage(`${POST_GLINER}/index.html`);
const inputs = JSON.parse(
  readFileSync(new URL("../tools/blog-figures/compressing-gliner-inputs.json", import.meta.url), "utf8"),
);
const squash = (text) => text.replace(/\s+/g, " ").trim();
const altOf = (name) => document.querySelector(`img[src$='/${name}']`).getAttribute("alt");
const megabytes = (size) => `${size.toLocaleString("en-US")} MB`;

describe("the Compressing GLiNER post", () => {
  test("the figures are rebuilt byte for byte from the committed inputs, and all shown", () => {
    // A figure's numbers come from the committed inputs, never from a hand edit.
    const built = buildGlinerFigures();
    const served = listSiteFiles(FIGURES_GLINER).map((file) => path.posix.basename(file));
    assert.deepEqual(served.sort(), Object.keys(built).sort());
    for (const [name, svg] of Object.entries(built)) {
      assert.equal(readFileSync(path.join(siteRoot, FIGURES_GLINER, name), "utf8"), svg, name);
    }
    const shown = document
      .querySelectorAll("figure img")
      .map((image) => path.posix.basename(image.getAttribute("src")));
    assert.deepEqual(shown.sort(), Object.keys(built).sort());
  });

  test("the post opens on the file's three sizes, which its text repeats", () => {
    // The first thing under the title is the result, as a picture; the text gives the same sizes.
    const opening = document.querySelector(".hero > h1").nextElementSibling;
    assert.ok(opening.querySelector("svg[aria-label]"), "the picture has a name");
    const prose = squash(
      document
        .querySelectorAll("main p")
        .map((part) => part.text)
        .join(" "),
    );
    for (const { name, size } of inputs.files) {
      assert.ok(squash(opening.text).includes(megabytes(size)), `${name} in the picture`);
      assert.ok(prose.includes(megabytes(size)), `${name} in the text`);
    }
    for (const memory of Object.values(inputs.memory)) assert.ok(prose.includes(`${memory} GB`));
  });

  test("a reader who cannot see the charts gets their numbers from the alt text", () => {
    // The charts have no table view, so the alt text must carry every number they draw.
    for (const [name, rows] of [
      ["collapse.svg", inputs.collapse],
      ["fix.svg", inputs.fix],
    ]) {
      for (const { found } of rows) assert.ok(altOf(name).includes(`${found} %`), `${name}: ${found}`);
    }
    for (const memory of Object.values(inputs.memory)) {
      assert.ok(altOf("memory.svg").includes(`${memory} GB`));
    }
  });
});

describe("the block-scales explorer", () => {
  test("stays hidden without JavaScript, and its controls have names", () => {
    // An empty drawing is never shown; the text around it says the same thing.
    const explorer = document.querySelector(".block-scales");
    assert.ok(explorer.hasAttribute("hidden"));
    assert.ok(explorer.querySelector("input[type='range']").getAttribute("aria-label"));
    assert.ok(explorer.querySelector("fieldset legend").text.trim());
  });

  test("a large number erases its neighbours, and only them", async () => {
    // What the reader sees at the slider's starting value: with one scale every small number
    // becomes zero; with one scale per block, the other blocks keep theirs.
    const file = path.join(siteRoot, "assets/js/block-scales/block-scales.js");
    const { roundInBlocks } = await import(pathToFileURL(file).href);
    const small = [0.3, -0.2, 0.1, 0.25];
    const numbers = [...small, 100, ...small.slice(1)];
    const zeros = (values) => values.filter((value) => value === 0).length;
    assert.equal(zeros(roundInBlocks(numbers, 8, 8).values), 7);
    const blocks = roundInBlocks(numbers, 8, 4);
    assert.equal(zeros(blocks.values.slice(0, 4)), 0);
    assert.equal(zeros(blocks.values.slice(4)), 3);
    assert.equal(blocks.scales.length, 2);
  });
});
