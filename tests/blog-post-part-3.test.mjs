/**
 * Checks of the blog post "Explaining a 3D point-cloud classifier, part 3": its figures are what
 * the generator draws from the committed inputs, each has its table view, every viewer has a still
 * twin and a small bundle, and the page shows made-up shapes only.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { buildPart3Figures, FIGURES_3, POST_3 } from "../tools/blog-figures/build.mjs";
import { listSiteFiles, readPage, resolveToFile, siteRoot } from "./site-files.mjs";

const page = `${POST_3}/index.html`;
const document = readPage(page);
const MADE_UP_SHAPES = [
  "cell-corners",
  "coarse-cells",
  "directions-shuffled",
  "directions",
  "half-points",
  "hidden-fifth",
  "in-cell",
  "object-only",
  "scan",
  "surroundings-only",
  "swapped",
];

describe("blog post, part 3", () => {
  test("the figures are rebuilt byte for byte from the committed inputs", () => {
    // A figure's numbers come from part-3-inputs.json, never from a hand edit: re-running
    // tools/blog-figures/build.mjs gives the served files.
    const built = buildPart3Figures();
    const served = listSiteFiles(FIGURES_3).filter((file) => file.endsWith(".svg"));
    assert.deepEqual(served.map((file) => path.posix.basename(file)).sort(), Object.keys(built).sort());
    for (const [name, svg] of Object.entries(built)) {
      assert.equal(readFileSync(path.join(siteRoot, FIGURES_3, name), "utf8"), svg, name);
    }
  });

  test("the post shows every generated figure, each with a table view and a finding as alt text", () => {
    // A reader who cannot read a picture opens "Table view" right under it; no figure is built and
    // left unused, and each picture's alt text states what it shows.
    const shown = [];
    for (const figure of document.querySelectorAll("figure")) {
      const image = figure.querySelector("img[src$='.svg']");
      if (!image || !image.getAttribute("src").includes("assets/img/blog")) continue;
      shown.push(path.posix.basename(image.getAttribute("src")));
      assert.ok(image.getAttribute("alt")?.trim().length > 40, `${image.getAttribute("src")} has alt text`);
      const view = figure.nextElementSibling;
      assert.ok(view?.matches("details.table-view"), `${image.getAttribute("src")} has a table view`);
      assert.ok(view.querySelector("table td"), `${image.getAttribute("src")}'s table view holds numbers`);
    }
    assert.deepEqual(shown.sort(), Object.keys(buildPart3Figures()).sort());
  });

  test("every viewer keeps a still twin and its bundle exists and stays small", () => {
    // Readers without JavaScript (or before the viewer loads) see the still; every bundle the page
    // asks for is served and below 40 kB, in the viewer's binary format.
    const viewers = document.querySelectorAll("pc-view");
    assert.ok(viewers.length > 0, "the page has viewers");
    for (const viewer of viewers) {
      const still = viewer.querySelector("img");
      assert.ok(still?.getAttribute("alt")?.trim(), `${viewer.getAttribute("src")} has a still twin`);
      resolveToFile(page, still.getAttribute("src"));
      const bundle = readFileSync(path.join(siteRoot, resolveToFile(page, viewer.getAttribute("src"))));
      assert.ok(bundle.length < 40_000, `${viewer.getAttribute("src")} is ${bundle.length} bytes`);
      assert.equal(bundle.subarray(0, 3).toString("latin1"), "PCV");
    }
  });

  test("no file of the post is a real scan: its bundles are exactly the made-up shapes", () => {
    // Part 3 shows no scan. Its folder holds the eleven bundles of the made-up chair scenes and
    // nothing derived from the dataset, and the page says so.
    const bundles = listSiteFiles(`${POST_3}/bundles`)
      .filter((file) => file.endsWith(".pcv"))
      .map((file) => path.posix.basename(file, ".pcv"));
    assert.deepEqual(bundles.sort(), [...MADE_UP_SHAPES].sort());
    for (const file of listSiteFiles(POST_3)) {
      assert.doesNotMatch(file, /edge-\d|\.h5$|obj_bg/i, file);
    }
    assert.match(document.text.replace(/\s+/g, " "), /Every shape on this page is made up/);
    assert.equal(document.querySelectorAll("img[src*='scanobjectnn-renders']").length, 0);
  });

  test("every marked number matches the committed input of the same registry id", () => {
    // A reader sees in the prose the same value the results registry recorded, for every id the
    // committed inputs hold; no data-r mark is left without an id.
    const recorded = new Map();
    const collect = (node) => {
      if (!node || typeof node !== "object") return;
      if (node.id && node.text) recorded.set(node.id, node.text);
      Object.values(node).forEach(collect);
    };
    for (const name of ["part-3-inputs.json", "part-3-inputs-scenes.json"]) {
      collect(JSON.parse(readFileSync(path.join(siteRoot, "../tools/blog-figures", name), "utf8")));
    }
    let compared = 0;
    for (const mark of document.querySelectorAll("[data-r]")) {
      const id = mark.getAttribute("data-r");
      assert.ok(id.trim(), "a data-r mark is empty");
      if (!recorded.has(id)) continue;
      assert.equal(mark.text.replace(/\s+/g, " ").trim(), recorded.get(id), id);
      compared += 1;
    }
    assert.ok(compared > 0, "no marked number was compared with an input");
  });

  test("the post links parts 1 and 2 and no part that is not published", () => {
    // A reader can go back to the earlier parts; nothing leads to a page that does not exist yet.
    const links = document.querySelectorAll("a[href]").map((link) => link.getAttribute("href"));
    assert.ok(links.some((href) => href.startsWith("../point-cloud-classifier-part-1/")));
    assert.ok(links.some((href) => href.startsWith("../point-cloud-classifier-part-2/")));
    assert.equal(links.filter((href) => /part-[7-9]/.test(href)).length, 0);
  });
});
