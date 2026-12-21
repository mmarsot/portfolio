/**
 * Part 2's object map, fused with the layer viewer: it draws every test object from the page's
 * own layer bundle where the viewer draws it, rings the four odd objects where the study placed
 * them, and its lens and picked dots tell the reader the classes and the network's answers the
 * study recorded.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { EDGE_BUNDLE, POST_2 } from "../tools/blog-figures/build.mjs";
import { readPage, resolveToFile, siteRoot } from "./site-files.mjs";

const moduleUrl = (file) => pathToFileURL(path.join(siteRoot, "assets/js/object-map", file)).href;
const { describeGroup, nearestObjects, objectsInLens, positionsAt, readBundle, summarise } = await import(
  moduleUrl("data.js")
);
const { throughLens } = await import(moduleUrl("draw.js"));
const { fillCard, placeCard } = await import(moduleUrl("scan.js"));
const page = `${POST_2}/index.html`;
const document = readPage(page);
const figure = document.querySelector("#lv-root.object-map");
const bundle = JSON.parse(readFileSync(path.join(siteRoot, EDGE_BUNDLE), "utf8"));
const data = readBundle(bundle);
const input = JSON.parse(
  readFileSync(
    path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../tools/blog-figures/part-2-edge-cases.json",
    ),
    "utf8",
  ),
);
const items = figure.querySelectorAll("[data-case]");
const places = items.map((item) => [
  Number(item.getAttribute("data-x")),
  Number(item.getAttribute("data-y")),
]);
const lastMap = data.layers.find(({ key }) => key === figure.getAttribute("data-case-layer"));
const mistakes = data.labels.flatMap((label, object) => (data.predicted[object] !== label ? [object] : []));

describe("part 2's object map", () => {
  test("the map is the layer viewer's, read from the same file", () => {
    // The lens, the outlines and the rings sit on the one map the viewer steps through, and they
    // read the same bundle from the site, so every dot is where the viewer puts it.
    const folder = figure.getAttribute("data-bundles");
    assert.equal(resolveToFile(page, figure.getAttribute("data-bundle")), EDGE_BUNDLE);
    assert.ok(EDGE_BUNDLE.includes(`/${folder}/`), folder);
    assert.equal(figure.getAttribute("data-case-layer"), input.layers.at(-1));
  });

  test("the map moves with the viewer's slider and network switch", () => {
    // On a layer the dots sit on that layer's map, before or after fine-tuning as the viewer shows;
    // halfway between two layers, halfway between their places, as the viewer slides.
    const last = bundle.layers.length - 1;
    assert.deepEqual(positionsAt(data, "after", last), lastMap.positions);
    assert.deepEqual(positionsAt(data, "before", 0), data.layers[0].before);
    assert.notDeepEqual(data.layers[0].before, data.layers[0].positions);
    const half = positionsAt(data, "after", last - 0.5);
    const [a, b] = [data.layers[last - 1].positions, data.layers[last].positions];
    half.forEach((value, at) => assert.ok(Math.abs(value - (a[at] + b[at]) / 2) < 1e-9));
  });

  test("each ringed dot is the recorded odd object, of its true class, linked to its scan", () => {
    // Picking ringed dot 1 says "a bag, taken for a box" and links to case 1's scan: that dot is the
    // recorded bag, where the study placed it, and the four follow the post's order.
    assert.equal(items.length, input.cases.length);
    const cases = nearestObjects(lastMap.positions, places);
    input.cases.forEach((edge, at) => {
      const [x, y] = edge.map.after.at(-1);
      assert.deepEqual(places[at], [x, y], edge.id);
      const object = cases[at];
      const [px, py] = [lastMap.positions[2 * object], lastMap.positions[2 * object + 1]];
      assert.ok(Math.hypot(px - x, py - y) < 1e-3, edge.id);
      assert.equal(data.classes[data.labels[object]].name, edge.true, edge.id);
      assert.equal(data.classes[data.predicted[object]].name, edge.predicted.after, edge.id);
      assert.equal(items[at].text.trim(), `The ${edge.true} taken for a ${edge.predicted.after}`);
      const target = items[at].getAttribute("data-href");
      assert.ok(document.querySelector(target)?.querySelector(`pc-view[src$='${edge.id}.pcv']`), target);
    });
  });

  test("the outlined mistakes are the first run's mistakes", () => {
    // The dots the map outlines as wrong are as many as the accuracy the post states leaves wrong.
    const stated = document.querySelector("[data-r='acc-test-with-background']").text.trim();
    const accuracy = 100 * (1 - mistakes.length / data.labels.length);
    assert.equal(`${accuracy.toFixed(1)} %`, stated);
  });

  test("the lens names the classes and mistakes of the dots it covers", () => {
    // Putting the lens over a mistake says how many objects it covers, of which classes, and names
    // the mistake as "a <class> taken for a <class>".
    const object = mistakes[0];
    const centre = [lastMap.positions[2 * object], lastMap.positions[2 * object + 1]];
    const covered = objectsInLens(lastMap.positions, centre, 0.2);
    assert.equal(covered[0], object);
    const summary = summarise(covered, data);
    assert.equal(summary.count, covered.length);
    assert.equal(
      summary.classes.reduce((sum, { count }) => sum + count, 0),
      covered.length,
    );
    const truth = data.classes[data.labels[object]].name;
    const answer = data.classes[data.predicted[object]].name;
    assert.ok(summary.mistakes.some((entry) => entry.object === object));
    assert.match(describeGroup(summary, "Under the lens"), new RegExp(`${truth} taken for an? ${answer}`));
  });

  test("the map keeps its outlines readable in the light and the dark theme", () => {
    // The map's ground follows the page's theme; outlines, rings and numbers stay clearly visible
    // against it, at a contrast of at least 7 to 1 in both themes.
    const css = readFileSync(path.join(siteRoot, "assets/css/object-map.css"), "utf8");
    const dark = css.slice(css.indexOf("@media (prefers-color-scheme: dark)"));
    const light = css.slice(0, css.indexOf("@media (prefers-color-scheme: dark)"));
    const colour = (block, name) => block.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, "i"))[1];
    const luminance = (hex) => {
      const channel = (at) => {
        const value = parseInt(hex.slice(at, at + 2), 16) / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
    };
    const contrast = (a, b) => {
      const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (high + 0.05) / (low + 0.05);
    };
    for (const block of [light, dark]) {
      assert.ok(contrast(colour(block, "--map-ink"), colour(block, "--map-ground")) >= 7);
      assert.ok(contrast(colour(block, "--map-ink"), colour(block, "--map-lens")) >= 7);
    }
    assert.ok(luminance(colour(dark, "--map-ground")) < 0.05, "the dark theme's map is dark");
  });

  test("the lens spreads the dots under it and leaves the rest of the map in place", () => {
    // Inside the lens, dots move away from its centre so a crowded group opens up; outside, nothing moves.
    const lens = { x: 100, y: 100, radius: 40 };
    const [nearX] = throughLens([110, 100], lens);
    assert.ok(nearX > 110 && nearX < 140);
    assert.deepEqual(throughLens([200, 100], lens).slice(0, 2), [200, 100]);
  });

  test("a picked dot's card opens beside it, clear of the pinned lens and inside the map", () => {
    // The card sits right of the lens, or left of it near the right edge, level with the dot and
    // never cut off by the map's edges, so it never hides the dot or the dots the lens spreads out.
    const map = { width: 600, height: 400 };
    const card = () => ({ offsetWidth: 200, offsetHeight: 120, style: {} });
    const box = ({ style }) => [parseFloat(style.left), parseFloat(style.top)];
    const lens = { x: 100, y: 200, radius: 40 };
    const rightOf = card();
    placeCard(rightOf, [110, 200], lens, map);
    assert.deepEqual(box(rightOf), [152, 140]);
    const leftOf = card();
    placeCard(leftOf, [490, 200], { ...lens, x: 500 }, map);
    assert.ok(box(leftOf)[0] + 200 <= 500 - 40);
    const nearTop = card();
    placeCard(nearTop, [300, 5], null, map);
    assert.equal(box(nearTop)[1], 8);
  });

  test("a picked dot's card gives its true label and the prediction, marking a wrong one", () => {
    // The card reads "True label: bag / Prediction: box" rather than a sentence, and the wrong
    // prediction stands out; a right one is not marked.
    const fake = (tag) => ({
      tag,
      attributes: {},
      children: [],
      setAttribute(name, value) {
        this.attributes[name] = value;
      },
      append(...children) {
        this.children.push(...children);
      },
      replaceChildren(...children) {
        this.children = children;
      },
      addEventListener() {},
    });
    globalThis.document = { createElement: fake };
    const text = (node) => (typeof node === "string" ? node : node.children.map(text).join(""));
    const rows = (card) => card.children.find(({ tag }) => tag === "dl").children;
    const wrong = fake("div");
    fillCard(wrong, { title: "A mistake", truth: "bag", answer: "box", target: null, number: 0 }, () => {});
    assert.deepEqual(rows(wrong).map(text), ["True label", "bag", "Prediction", "box"]);
    assert.equal(rows(wrong)[3].attributes.class, "object-map-wrong");
    const right = fake("div");
    fillCard(
      right,
      { title: "A test object", truth: "bed", answer: "bed", target: null, number: 0 },
      () => {},
    );
    assert.equal(rows(right)[3].attributes.class, undefined);
    delete globalThis.document;
  });
});
