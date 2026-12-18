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

  test("every generated figure has a dark-theme colour for each colour it draws", () => {
    // In the dark theme a figure must not stay a white block: each colour it draws with is
    // swapped by its own prefers-color-scheme rule.
    for (const [name, svg] of Object.entries(buildFigures())) {
      const dark = svg.match(/@media \(prefers-color-scheme: dark\) \{(.*?)\}<\/style>/)?.[1] ?? "";
      const drawn = new Set([...svg.matchAll(/ (?:fill|stroke)="(#[0-9a-f]{6})"/g)].map((match) => match[1]));
      assert.ok(drawn.size > 0, name);
      for (const colour of drawn) assert.ok(dark.includes(`[fill="${colour}"]`), `${name}: ${colour}`);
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

  test("each remark mark describes the hidden note right under its paragraph", () => {
    // A careful reader hovers or focuses the mark to read the note, and a screen reader hears the
    // note as the mark's description; the note sits right after the paragraph it belongs to.
    const marks = document.querySelectorAll(".remark-mark");
    assert.ok(marks.length > 0);
    for (const mark of marks) {
      assert.equal(mark.tagName, "BUTTON");
      const note = document.getElementById(mark.getAttribute("aria-describedby"));
      assert.ok(note?.classList.contains("remark-note"), mark.getAttribute("aria-describedby"));
      assert.equal(mark.closest("p").nextElementSibling, note);
    }
    const css = readFileSync(path.join(siteRoot, "assets/css/post.css"), "utf8");
    assert.match(css, /p:has\(\.remark-mark:hover[^)]*\) \+ \.remark-note/);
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

  test("an old link to the separate explorer page lands on the explorer in the post", () => {
    // The explorer moved into the post's data section; the old page sends readers there.
    const oldPage = `${POST}/explorer/index.html`;
    const old = readPage(oldPage);
    const refresh = old.querySelector('meta[http-equiv="refresh"]').getAttribute("content");
    const target = refresh.split("url=")[1];
    assert.equal(resolveToFile(oldPage, target.split("#")[0]), page);
    assert.equal(target.split("#")[1], "processing");
    assert.ok(document.getElementById("processing").querySelector("#pipeline"));
  });
});
