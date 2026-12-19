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
const partTwo = JSON.parse(
  readFileSync(
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../tools/blog-figures/part-2-checks.json"),
    "utf8",
  ),
);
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
  });

  test("the scores table shows the recorded results, frozen / fine-tuned in each cell", () => {
    // A reader comparing the table with the chart above it sees the same numbers, each variant's
    // frozen score first and its fine-tuned score after the slash, as in part 2, in %, as the caption says.
    const rows = document
      .querySelectorAll("#scores-table tbody tr")
      .map((row) => row.querySelectorAll("th, td").map((cell) => cell.text.trim().replace(/\s+/g, " ")));
    const pair = (tuned, frozen, format) => `${format(frozen)} / ${format(tuned)}`;
    const score = (value) => value.toFixed(1);
    const expected = results.scores.map((tuned, i) => {
      const frozen = results.frozenScores[i];
      return [
        tuned.variant,
        pair(tuned.epoch, frozen.epoch, String),
        ...["valAcc", "valMacc", "testAcc", "testMacc"].map((key) => pair(tuned[key], frozen[key], score)),
      ];
    });
    assert.deepEqual(rows, expected);
    assert.match(
      document.querySelector("#scores-table caption").text,
      /in %, each cell frozen \/ fine-tuned/,
    );
  });

  test("the three-seed table and its summary show the recorded runs", () => {
    // A reader sees the three trainings of one recipe as recorded, and the sentence under the
    // table repeats part 2's count of mistakes shared by all three, so the two parts agree.
    const rows = document
      .querySelectorAll("#seeds-table tbody tr")
      .map((row) => row.querySelectorAll("th, td").map((cell) => cell.text.trim().replace(" %", "")));
    const expected = results.seedRuns.map((run) => [
      String(run.seed),
      String(run.epoch),
      ...[run.valAcc, run.valMacc, run.testAcc, run.testMacc].map((score) => score.toFixed(1)),
    ]);
    assert.deepEqual(rows, expected);
    const overlap = partTwo.error_overlap;
    const summary = document
      .getElementById("seeds-table")
      .closest(".table-scroll")
      .nextElementSibling.text.replace(/\s+/g, " ");
    const [first] = results.seedRuns;
    const wrongEverywhere = overlap.objects_wrong_in_n_runs["3"];
    const wrongSomewhere = first.testObjects - overlap.objects_wrong_in_n_runs["0"];
    for (const run of results.seedRuns)
      assert.equal(run.testObjects - run.testRight, overlap.mistakes_per_run);
    assert.match(summary, new RegExp(`${first.testRight} of the ${first.testObjects} test objects`));
    assert.match(
      summary,
      new RegExp(`${overlap.mistakes_per_run} wrong objects, only ${wrongEverywhere} are wrong in all three`),
    );
    assert.match(summary, new RegExp(`${wrongSomewhere} objects are wrong in at least one`));
  });

  test("the explained model's mistakes are told from its recorded results", () => {
    // The section that names the model the series explains describes that model, OBJ_BG: its
    // most confused pairs and weakest classes as recorded, and the hardest variant's cross-check.
    const section = document.getElementById("explained-model-title").parentNode;
    const prose = section.text.replace(/\s+/g, " ");
    const { mistakes } = results;
    const shown = mistakes.pairs.reduce((sum, pair) => sum + pair.mistakes, 0);
    assert.equal(mistakes.variant, "OBJ_BG");
    assert.match(prose, new RegExp(`account for ${shown} of its ${mistakes.wrong} wrong test objects`));
    const [weakest, ...next] = mistakes.weakestClasses;
    assert.match(
      prose,
      new RegExp(`Box is the weakest class: ${weakest.accuracy} % of its ${weakest.testObjects} test`),
    );
    for (const cls of next) assert.match(prose, new RegExp(`${cls.name} \\(${cls.accuracy} %\\)`, "i"));
    const check = mistakes.hardestVariantCheck;
    assert.match(
      prose,
      new RegExp(`with ${check.topPairMistakes} mistakes over ${check.testCopies.toLocaleString("en")}`),
    );
    assert.match(prose, new RegExp(`with ${check.weakestAccuracy} % right`));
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
