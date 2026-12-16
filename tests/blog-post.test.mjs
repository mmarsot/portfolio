/**
 * Checks of the blog post "Explaining a 3D point-cloud classifier, part 1":
 * every chart and sketch is what the figure generator draws from committed
 * inputs, and every score a reader sees matches the project's recorded results.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { buildFigures, FIGURES, POST } from "../tools/blog-figures/build.mjs";
import { listSiteFiles, readPage, resolveToFile, siteRoot } from "./site-files.mjs";

const page = `${POST}/index.html`;
const document = readPage(page);
const results = JSON.parse(
  readFileSync(
    path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../tools/blog-figures/pointcloud-xai-results.json",
    ),
    "utf8",
  ),
);

describe("blog post, part 1", () => {
  test("every chart and sketch is rebuilt byte for byte from the committed inputs", () => {
    // A figure's numbers come from the explorer's synthetic bundles or the recorded results,
    // never from a hand edit: re-running tools/blog-figures/build.mjs gives the served files.
    const built = buildFigures();
    const served = listSiteFiles(FIGURES).filter((file) => file.endsWith(".svg"));
    assert.deepEqual(served.map((file) => path.posix.basename(file)).sort(), Object.keys(built).sort());
    for (const [name, svg] of Object.entries(built)) {
      assert.equal(readFileSync(path.join(siteRoot, FIGURES, name), "utf8"), svg, name);
    }
  });

  test("the post shows every generated figure", () => {
    // No figure is built and left unused, and the post shows no stale one.
    const shown = document
      .querySelectorAll("img")
      .map((img) => resolveToFile(page, img.getAttribute("src")))
      .filter((file) => file.endsWith(".svg"));
    assert.deepEqual(
      shown.map((file) => path.posix.basename(file)).sort(),
      Object.keys(buildFigures()).sort(),
    );
  });

  test("the scores table shows the recorded results", () => {
    // A reader comparing the table with the chart above it sees the same numbers.
    const rows = document
      .querySelectorAll(".data-table tbody tr")
      .map((row) => row.querySelectorAll("th, td").map((cell) => cell.text.trim().replace(" %", "")));
    const expected = results.scores.map((s) =>
      [s.variant, s.epoch, s.valAcc, s.valMacc, s.testAcc, s.testMacc].map(String),
    );
    assert.deepEqual(rows, expected);
  });

  test("the post leads to its explorer, which leads back", () => {
    // From the post a reader opens the explorer, and from the explorer returns to the post.
    const explorer = `${POST}/explorer/index.html`;
    const fromPost = document
      .querySelectorAll("a[href]")
      .map((a) => resolveToFile(page, a.getAttribute("href").split("?")[0]));
    assert.ok(fromPost.includes(explorer));
    const back = readPage(explorer)
      .querySelectorAll("main a[href]")
      .map((a) => resolveToFile(explorer, a.getAttribute("href")));
    assert.ok(back.includes(page));
  });
});
