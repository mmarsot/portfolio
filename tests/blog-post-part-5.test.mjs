/**
 * Checks of the blog post "Explaining a 3D point-cloud classifier, part 5": its figures are what
 * the generator draws from the committed inputs, each has its table view, every viewer has a still
 * twin and a small bundle, and the page shows made-up shapes only (it holds no real scan).
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { buildPart5Figures, FIGURES_5, POST_5 } from "../tools/blog-figures/build.mjs";
import { listSiteFiles, readPage, resolveToFile, siteRoot } from "./site-files.mjs";

const page = `${POST_5}/index.html`;
const document = readPage(page);
/**
 * The bundles expected under bundles/shapes/ (file names without .pcv). EDITOR: complete this list
 * once the made-up chair's shapes exist; it is empty while the page holds only placeholders.
 */
const MADE_UP_SHAPES = ["cells-0", "cells-1", "cells-2", "cells-3", "cells-4", "readout"];

describe("blog post, part 5", () => {
  test("the figures are rebuilt byte for byte from the committed inputs", () => {
    // A figure's numbers come from the part-5-inputs files, never from a hand edit: re-running
    // tools/blog-figures/build.mjs gives the served files.
    const built = buildPart5Figures();
    const served = listSiteFiles(FIGURES_5).filter((file) => file.endsWith(".svg"));
    assert.deepEqual(served.map((file) => path.posix.basename(file)).sort(), Object.keys(built).sort());
    for (const [name, svg] of Object.entries(built)) {
      assert.equal(readFileSync(path.join(siteRoot, FIGURES_5, name), "utf8"), svg, name);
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
      assert.ok(view.querySelector("td"), `${image.getAttribute("src")}'s table view holds its numbers`);
    }
    assert.deepEqual(shown.sort(), Object.keys(buildPart5Figures()).sort());
  });

  test("every viewer keeps a still twin and its bundle exists and stays small", () => {
    // Readers without JavaScript (or before the viewer loads) see the still; every bundle the page
    // asks for is served and below 40 kB, in the viewer's binary format. Nine viewers: the chair at
    // five cell sizes and at four depths of stage 3.
    assert.equal(document.querySelectorAll("pc-view").length, 9);
    for (const viewer of document.querySelectorAll("pc-view")) {
      const still = viewer.querySelector("img");
      assert.ok(still?.getAttribute("alt")?.trim(), `${viewer.getAttribute("src")} has a still twin`);
      resolveToFile(page, still.getAttribute("src"));
      const bundle = readFileSync(path.join(siteRoot, resolveToFile(page, viewer.getAttribute("src"))));
      assert.ok(bundle.length < 40_000, `${viewer.getAttribute("src")} is ${bundle.length} bytes`);
      assert.equal(bundle.subarray(0, 3).toString("latin1"), "PCV");
    }
  });

  test("its bundles are exactly the made-up shapes and nothing comes from the dataset", () => {
    // The chair is drawn by code: the shapes folder holds the listed bundles and nothing derived
    // from the dataset, and the page says every shape on it is made up.
    const folder = `${POST_5}/bundles`;
    const bundles = existsSync(path.join(siteRoot, folder))
      ? listSiteFiles(folder).filter((file) => file.endsWith(".pcv"))
      : [];
    assert.deepEqual(
      bundles.map((file) => path.posix.basename(file, ".pcv")).sort(),
      [...MADE_UP_SHAPES].sort(),
    );
    for (const file of listSiteFiles(POST_5)) {
      assert.doesNotMatch(file, /edge-\d|\.h5$|obj_bg|objects\//i, file);
    }
    assert.match(document.text.replace(/\s+/g, " "), /Every shape on this page is made up/);
    assert.equal(document.querySelectorAll("img[src*='scanobjectnn-renders']").length, 0);
  });

  test("every number marked as a result carries its registry id", () => {
    // Each measured number is tied to the results registry: no data-r mark is left empty.
    const marks = document.querySelectorAll("[data-r]");
    assert.ok(marks.length > 0, "the post marks its numbers");
    for (const mark of marks) {
      assert.ok(mark.getAttribute("data-r").trim(), "a data-r mark is empty");
    }
  });

  test("the post links parts 1 to 4 and no part that is not published", () => {
    // A reader can go back to the earlier parts; nothing leads to a page that does not exist yet.
    const links = document.querySelectorAll("a[href]").map((link) => link.getAttribute("href"));
    for (const number of [1, 2, 3, 4]) {
      assert.ok(links.some((href) => href.startsWith(`../point-cloud-classifier-part-${number}/`)));
    }
    assert.equal(links.filter((href) => /part-[6-9]/.test(href)).length, 0);
  });

  test("the page keeps to the series' plain words and uses no dash as punctuation", () => {
    // The series says "training run", "class score" and "read-out"; internal jargon stays out, no
    // result is said to "pass", and the running text uses no em or en dash.
    const words = document.text.toLowerCase();
    for (const banned of [
      "seed",
      "arm",
      "scout",
      "pilot",
      "round",
      "pass mark",
      "passes",
      "passed",
      "bar",
      "beat",
      "copy",
      "captain",
      "firstmate",
      "ablation",
      "ood",
    ]) {
      assert.doesNotMatch(words, new RegExp(`\\b${banned}\\b`), banned);
    }
    assert.doesNotMatch(document.text, /[\u2013\u2014]/);
  });
});
