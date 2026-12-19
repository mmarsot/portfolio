/**
 * Checks of the blog post "Explaining a 3D point-cloud classifier, part 4": its figures are what
 * the generator draws from the committed inputs, each has its table view, every viewer has a still
 * twin and a small bundle, and the page shows made-up shapes only.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { buildPart4Figures, FIGURES_4, POST_4 } from "../tools/blog-figures/build.mjs";
import { listSiteFiles, readPage, resolveToFile, siteRoot } from "./site-files.mjs";

const page = `${POST_4}/index.html`;
const document = readPage(page);
const MADE_UP_SHAPES = ["empty-rows", "order-a", "order-b", "scan", "swap-0", "swap-1", "swap-2", "swap-3"];
const REAL_MAPS = ["map-1", "map-2"];
const OBJECTS_4 = `${POST_4}/bundles/objects`;
const STILLS_4 = `${POST_4}/stills/objects`;
const DATASET_PAGE = "https://hkust-vgd.github.io/scanobjectnn/";
/** The one figure that sketches a method and draws no data: its table view is a short list. */
const SKETCH = "ig-path.svg";

describe("blog post, part 4", () => {
  test("the figures are rebuilt byte for byte from the committed inputs", () => {
    // A figure's numbers come from part-4-inputs.json, never from a hand edit: re-running
    // tools/blog-figures/build.mjs gives the served files.
    const built = buildPart4Figures();
    const served = listSiteFiles(FIGURES_4).filter((file) => file.endsWith(".svg"));
    assert.deepEqual(served.map((file) => path.posix.basename(file)).sort(), Object.keys(built).sort());
    for (const [name, svg] of Object.entries(built)) {
      assert.equal(readFileSync(path.join(siteRoot, FIGURES_4, name), "utf8"), svg, name);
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
      const detail = path.posix.basename(image.getAttribute("src")) === SKETCH ? "li" : "td";
      assert.ok(view.querySelector(detail), `${image.getAttribute("src")}'s table view holds its numbers`);
    }
    assert.deepEqual(shown.sort(), Object.keys(buildPart4Figures()).sort());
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

  test("its made-up bundles are exactly the made-up shapes", () => {
    // The chair and table scenes are drawn by code: their folder holds the eight bundles and nothing
    // derived from the dataset, and the page says every other shape is made up.
    const bundles = listSiteFiles(`${POST_4}/bundles/shapes`)
      .filter((file) => file.endsWith(".pcv"))
      .map((file) => path.posix.basename(file, ".pcv"));
    assert.deepEqual(bundles.sort(), [...MADE_UP_SHAPES].sort());
    for (const file of listSiteFiles(POST_4)) {
      assert.doesNotMatch(file, /edge-\d|\.h5$|obj_bg/i, file);
    }
    assert.match(
      document.text.replace(/\s+/g, " "),
      /Apart from the two scanned chairs, every shape on this page is made up/,
    );
    assert.equal(document.querySelectorAll("img[src*='scanobjectnn-renders']").length, 0);
  });

  test("real scans appear only as two credit maps, each with a still twin, a credit and under 40 kB", () => {
    // Visitors may turn two chosen real chairs, never download a scan: exactly two bundles named
    // map-1 and map-2, each small, in the viewer's format, with a credit channel, shown by a viewer
    // whose still twin exists and whose figure credits ScanObjectNN with a link to its page.
    const bundles = listSiteFiles(OBJECTS_4).filter((file) => file.endsWith(".pcv"));
    assert.deepEqual(bundles.map((file) => path.posix.basename(file, ".pcv")).sort(), REAL_MAPS);
    const stills = listSiteFiles(STILLS_4).filter((file) => file.endsWith(".webp"));
    assert.deepEqual(stills.map((file) => path.posix.basename(file, ".webp")).sort(), REAL_MAPS);
    for (const file of bundles) {
      const bytes = readFileSync(path.join(siteRoot, file));
      assert.ok(bytes.length < 40_000, `${file} is ${bytes.length} bytes`);
      assert.equal(bytes.subarray(0, 3).toString("latin1"), "PCV", file);
      const header = JSON.parse(bytes.subarray(12, 12 + bytes.readUInt32LE(8)).toString("utf8"));
      assert.deepEqual(header.meta, { class: "chair" }, `${file} names its class and nothing else`);
      assert.ok(
        header.channels.some((channel) => channel.name === "credit"),
        `${file} has a credit`,
      );
    }
    const viewers = document
      .querySelectorAll("pc-view")
      .filter((viewer) => resolveToFile(page, viewer.getAttribute("src")).startsWith(OBJECTS_4));
    assert.deepEqual(
      viewers.map((viewer) => resolveToFile(page, viewer.getAttribute("src"))).sort(),
      REAL_MAPS.map((id) => `${OBJECTS_4}/${id}.pcv`),
    );
    for (const viewer of viewers) {
      const id = path.posix.basename(viewer.getAttribute("src"), ".pcv");
      assert.equal(viewer.getAttribute("channel"), "credit", id);
      const still = viewer.querySelector("img");
      assert.equal(resolveToFile(page, still.getAttribute("src")), `${STILLS_4}/${id}.webp`);
      assert.ok(still.getAttribute("alt")?.trim(), `${id} has alt text`);
      const caption = viewer.closest("figure")?.querySelector("figcaption");
      assert.ok(caption?.text.includes("ScanObjectNN"), `${id} credits ScanObjectNN`);
      assert.ok(
        caption.querySelectorAll("a").some((link) => link.getAttribute("href") === DATASET_PAGE),
        `${id} links the dataset's page`,
      );
    }
  });

  test("every number marked as a result carries its registry id", () => {
    // Each measured number is tied to the results registry: no data-r mark is left empty.
    const marks = document.querySelectorAll("[data-r]");
    assert.ok(marks.length > 0, "the post marks its numbers");
    for (const mark of marks) {
      assert.ok(mark.getAttribute("data-r").trim(), "a data-r mark is empty");
    }
  });

  test("the post links parts 1 to 3 and no part that is not published", () => {
    // A reader can go back to the earlier parts; nothing leads to a page that does not exist yet.
    const links = document.querySelectorAll("a[href]").map((link) => link.getAttribute("href"));
    assert.ok(links.some((href) => href.startsWith("../point-cloud-classifier-part-1/")));
    assert.ok(links.some((href) => href.startsWith("../point-cloud-classifier-part-2/")));
    assert.ok(links.some((href) => href.startsWith("../point-cloud-classifier-part-3/")));
    assert.equal(links.filter((href) => /part-[5-9]/.test(href)).length, 0);
  });

  test("the page keeps to the series' plain words", () => {
    // The series says "training run", "class score", "empty input" and "credit"; internal jargon
    // stays out, and the usual name "baseline" appears once, in brackets, in the glossary.
    const words = document.text.toLowerCase();
    for (const banned of [
      "seed",
      "arm",
      "scout",
      "pilot",
      "round",
      "pass mark",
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
    assert.equal((words.match(/\bbaselines?\b/g) ?? []).length, 1);
    // The usual name appears once in brackets; the registered text "0.008 logits" is the only other use.
    assert.equal((words.replace("0.008 logits", "").match(/\blogits?\b/g) ?? []).length, 1);
  });
});
