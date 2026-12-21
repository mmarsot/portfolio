/**
 * Part 2's layer buttons: the built viewer numbers them "1 stage 0" to "8 scores"; the page's
 * regrouping script shows them as "stage 0" to "scores" under Encoder and Head, and leaves any
 * other set of buttons as the viewer drew it.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { EDGE_BUNDLE } from "../tools/blog-figures/build.mjs";
import { siteRoot } from "./site-files.mjs";

const { relabel } = await import(pathToFileURL(path.join(siteRoot, "assets/js/layer-groups.js")).href);
const viewer = readFileSync(path.join(siteRoot, "assets/js/pointcloud-layers/layers.js"), "utf8");
const bundle = JSON.parse(readFileSync(path.join(siteRoot, EDGE_BUNDLE), "utf8"));
const viewerTexts = ["stage 0", "stage 1", "stage 2", "stage 3", "stage 4", "head 1", "head 2", "scores"].map(
  (label, at) => `${at + 1} ${label}`,
);

describe("part 2's layer buttons", () => {
  test("the buttons read stage 0 to scores, five under Encoder and three under Head", () => {
    // A reader sees one numbering only, the stage numbers, and which layers are the encoder's.
    const layers = relabel(viewerTexts);
    assert.deepEqual(
      layers.map(({ label }) => label),
      ["stage 0", "stage 1", "stage 2", "stage 3", "stage 4", "head 1", "head 2", "scores"],
    );
    assert.deepEqual(
      layers.map(({ group }) => group),
      ["encoder", "encoder", "encoder", "encoder", "encoder", "head", "head", "head"],
    );
    assert.equal(layers[7].name, "Class scores");
  });

  test("buttons it does not recognise are left as the viewer drew them", () => {
    // A rebuilt viewer with other layers keeps working, unregrouped, instead of getting wrong labels.
    assert.equal(relabel(viewerTexts.slice(0, 7)), null);
    assert.equal(relabel(viewerTexts.map((text) => text.replace("head", "layer"))), null);
    assert.ok(relabel(relabel(viewerTexts).map(({ label }) => label)), "already relabelled is fine");
  });

  test("the served viewer still writes the button texts the regrouping expects", () => {
    // Until the labels move into the viewer itself, its build must keep its eight layers and its
    // "number, short name" buttons, or the post's buttons would stay doubly numbered.
    assert.equal(bundle.layers.length, viewerTexts.length);
    for (const text of viewerTexts) assert.ok(viewer.includes(`short:"${text.replace(/^\d+ /, "")}"`), text);
    assert.match(viewer, /textContent=`\$\{\w+\+1\} \$\{\w+\(\w+\.key\)\.short\}`/);
  });
});
