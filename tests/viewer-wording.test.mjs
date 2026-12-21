/**
 * Part 2 names its two networks by their encoder, "frozen" and "fine-tuned", side by side, never
 * "before" and "after" fine-tuning: the page's own words, and the pinned layer viewer's words as the
 * page rewrites them (site/assets/js/object-map/wording.js).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { POST_2 } from "../tools/blog-figures/build.mjs";
import { readPage, siteRoot } from "./site-files.mjs";

const { reword } = await import(pathToFileURL(path.join(siteRoot, "assets/js/object-map/wording.js")).href);
const viewer = readFileSync(path.join(siteRoot, "assets/js/pointcloud-layers/layers.js"), "utf8");
const document = readPage(`${POST_2}/index.html`);
const BEFORE_AFTER = /\b(before|after)\b fine-tuning|, (before|after)$/i;

describe("part 2's two networks are named by their frozen or fine-tuned encoder", () => {
  test("the viewer's network choice reads 'Frozen encoder' and 'Fine-tuned encoder'", () => {
    // The radio buttons a reader picks a network with, as the viewer names them and the page shows them.
    const names = [...viewer.matchAll(/(?:before|after):\{name:"([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(names.map(reword), ["Frozen encoder", "Fine-tuned encoder"]);
  });

  test("the viewer's notes, labels and stats name the networks the same way", () => {
    // Every viewer sentence with a network in it, as the viewer builds it for the reader.
    const written = [
      ...[...viewer.matchAll(/"([^"]*\b(?:before|after)\b fine-tuning[^"]*)"/g)].map((match) => match[1]),
      "After fine-tuning: encoder and head trained together · 36 numbers per object",
      "Map of 581 objects at encoder stage 0, after fine-tuning",
      "Neighbour vote at every layer, before fine-tuning and after fine-tuning, from 0 to 100 %",
      "neighbour vote, before",
      "silhouette, after",
    ];
    assert.ok(written.length > 5, "the viewer's own sentences are found");
    for (const text of written) assert.doesNotMatch(reword(text), BEFORE_AFTER, text);
    assert.equal(reword("neighbour vote, before"), "neighbour vote, frozen");
  });

  test("the page's own words never say before or after fine-tuning", () => {
    // The prose, the viewer's key and the captions name the frozen or the fine-tuned network.
    const text = document.querySelector("main").text.replace(/\s+/g, " ");
    assert.doesNotMatch(text, /\b(before|after)\b fine-tuning/i);
  });
});
