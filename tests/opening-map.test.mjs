/**
 * Part 2's opening figure: the test objects on the fine-tuned network's map, layer after layer,
 * with one outlier ringed and shown in 3D beside the maps (tools/blog-figures/opening-map.mjs).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { EDGE_BUNDLE, POST_2 } from "../tools/blog-figures/build.mjs";
import {
  OPENING_CASE,
  OPENING_LAYERS,
  OPENING_SIZE,
  VIEWER_FRAME,
  openingMapData,
} from "../tools/blog-figures/opening-map.mjs";
import { readPage, siteRoot } from "./site-files.mjs";

const here = path.dirname(new URL(import.meta.url).pathname);
const bundle = JSON.parse(readFileSync(path.join(siteRoot, EDGE_BUNDLE), "utf8"));
const cases = JSON.parse(
  readFileSync(path.join(here, "../tools/blog-figures/part-2-edge-cases.json"), "utf8"),
);
const document = readPage(`${POST_2}/index.html`);

describe("part 2's opening figure", () => {
  test("it follows the features from the network's first stage to its class scores", () => {
    // The opening picture shows how the features progress through the network, in its order,
    // ending on the class scores.
    const order = bundle.layers.map((layer) => layer.key);
    const shown = OPENING_LAYERS.map(([key]) => order.indexOf(key));
    assert.ok(
      shown.every((at, i) => at >= 0 && (i === 0 || at > shown[i - 1])),
      "layers in order",
    );
    assert.equal(shown[0], 0, "it starts at the first stage");
    assert.equal(OPENING_LAYERS.at(-1)[0], "logits", "it ends on the class scores");
  });

  test("the ringed dot and the scan beside the maps are the same outlier", () => {
    // The teaser follows one outlier: the ring on each map sits where that object is on the map, and
    // the 3D view beside the maps shows that same object, so a reader can turn what they see ringed.
    const edge = cases.cases[OPENING_CASE - 1];
    openingMapData(bundle, cases).maps.forEach((map) => {
      assert.deepEqual(map.ring, edge.map.after[cases.layers.indexOf(map.key)], map.name);
    });
    const figure = document.querySelector("img[src$='opening-map.svg']").closest("figure");
    const views = figure.querySelectorAll("pc-view");
    assert.equal(views.length, 1, "one scan in the teaser");
    assert.equal(path.posix.basename(views[0].getAttribute("src"), ".pcv"), edge.id);
  });

  test("its table view gives each map's numbers from the published bundle", () => {
    // A reader who opens "Table view" reads, for each map, the neighbour vote and silhouette the
    // figure's own data holds, so the numbers cannot drift from the picture.
    const figure = document.querySelector("img[src$='opening-map.svg']").closest("figure");
    const rows = figure.nextElementSibling
      .querySelectorAll("tbody tr")
      .map((row) => row.querySelectorAll("th, td").map((cell) => cell.text.trim()));
    const expected = openingMapData(bundle, cases).maps.map((map) => [
      map.name,
      `${(map.knn * 100).toFixed(1)} %`,
      map.silhouette.toFixed(2).replace("-", "−"),
    ]);
    assert.deepEqual(rows, expected);
  });

  test("the 3D scan lies on the frame the drawing leaves for it, beside its labels", () => {
    // The line from the ring ends at a panel; the page lays the scan exactly on the panel's frame,
    // at any width, and the panel names the object's true label and the network's prediction.
    const svg = readFileSync(
      path.join(siteRoot, "assets/img/blog/point-cloud-classifier-part-2/opening-map.svg"),
      "utf8",
    );
    assert.match(svg, new RegExp(`viewBox="0 0 ${OPENING_SIZE.width} ${OPENING_SIZE.height}"`));
    const img = document.querySelector("img[src$='opening-map.svg']");
    assert.deepEqual(
      [img.getAttribute("width"), img.getAttribute("height")],
      [String(OPENING_SIZE.width), String(OPENING_SIZE.height)],
    );
    const css = readFileSync(path.join(siteRoot, "assets/css/opening-map.css"), "utf8");
    const rule = css.match(/\.opening-map-stage > pc-view \{([^}]*)\}/)[1];
    const share = (name) => Number(rule.match(new RegExp(`\\b${name}: ([\\d.]+)%`))[1]);
    assert.ok(Math.abs(share("left") - (100 * VIEWER_FRAME.x) / OPENING_SIZE.width) < 0.01, "left");
    assert.ok(Math.abs(share("top") - (100 * VIEWER_FRAME.y) / OPENING_SIZE.height) < 0.01, "top");
    assert.ok(Math.abs(share("width") - (100 * VIEWER_FRAME.width) / OPENING_SIZE.width) < 0.01, "width");
    assert.equal(VIEWER_FRAME.width / VIEWER_FRAME.height, 4 / 3, "the frame is 4:3, like the scan's box");
    const edge = cases.cases[OPENING_CASE - 1];
    assert.match(svg, new RegExp(`>${edge.true}</text>`), "true label");
    assert.match(svg, new RegExp(`>${edge.predicted.after}</text>`), "prediction");
  });
});
