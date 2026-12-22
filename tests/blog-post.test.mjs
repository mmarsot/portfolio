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

  test("the scores table shows OBJ_BG's recorded results, frozen / fine-tuned in each cell", () => {
    // A reader sees the study's one dataset version, its frozen score first and its fine-tuned
    // score after the slash, as in part 2, in %, as the caption says.
    const rows = document
      .querySelectorAll("#scores-table tbody tr")
      .map((row) => row.querySelectorAll("th, td").map((cell) => cell.text.trim().replace(/\s+/g, " ")));
    const pair = (tuned, frozen, format) => `${format(frozen)} / ${format(tuned)}`;
    const score = (value) => value.toFixed(1);
    const studied = (run) => run.variant === "OBJ_BG";
    const expected = results.scores.filter(studied).map((tuned) => {
      const frozen = results.frozenScores.find(studied);
      return [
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
    // A reader sees the three trainings of one recipe as recorded: the sentence under the table
    // gives their shared score, and the overlap figure's caption gives the mistakes they share,
    // the counts part 2 relies on, so the two parts agree.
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
    // The overlap itself is told by the figure under the summary, in its caption.
    const caption = document
      .querySelector('img[src$="error-overlap.svg"]')
      .closest("figure")
      .querySelector("figcaption")
      .text.replace(/\s+/g, " ");
    assert.match(caption, new RegExp(`each get ${overlap.mistakes_per_run} of the ${first.testObjects}`));
    assert.match(caption, new RegExp(`only ${wrongEverywhere} objects are wrong in all three`));
    assert.match(caption, new RegExp(`the ${wrongSomewhere} objects that at least one`));
  });

  test("the explained model's mistakes are told from its recorded results", () => {
    // The results describe the model the series explains, fine-tuned on OBJ_BG: its most
    // confused pairs and weakest classes as recorded.
    const section = document.getElementById("mistakes").parentNode;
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
  });

  test("the intro outlines all three parts, each by its own title, linked in order", () => {
    // A reader sees the whole series up front and can jump to any part; the outline uses each
    // part's own title, so it cannot drift from the parts.
    const items = document.querySelectorAll(".series-outline li");
    assert.equal(items.length, 3);
    items.forEach((item, at) => {
      const part = at + 1;
      const pagePath = `blog/point-cloud-classifier-part-${part}/index.html`;
      const title = readPage(pagePath).querySelector("h1").text.replace(/\s+/g, " ").trim();
      const name = title.slice(title.toLowerCase().indexOf(`part ${part}: `) + `part ${part}: `.length);
      const link = item.querySelector("a");
      if (part === 1) assert.equal(link, null, "part 1 is this page");
      else assert.equal(link.getAttribute("href"), `../point-cloud-classifier-part-${part}/`);
      const shown = (link ?? item.querySelector("strong")).text.trim();
      assert.equal(shown.toLowerCase(), name.toLowerCase(), `part ${part}`);
    });
    assert.ok(
      document.querySelectorAll(".hero ul.tags li").length >= 5,
      "keywords say what the series covers",
    );
  });

  test("each section leads with its point and folds the detail until a reader opens it", () => {
    // A reader gets the takeaway and the figures first; the method behind them waits in closed
    // "More: …" folds that say what they hold, so the first read stays short.
    const folds = document.querySelectorAll("details.more");
    assert.ok(folds.length >= 3, "the model and results sections fold their detail");
    for (const fold of folds) {
      assert.ok(!fold.hasAttribute("open"), "closed at first");
      assert.match(fold.querySelector("summary").text.trim(), /^More: \S/);
      assert.ok(fold.querySelector("p, ul"), "it holds the detail");
      const section = fold.closest("section");
      const lead = section.querySelectorAll("p").find((paragraph) => !paragraph.closest("details"));
      assert.ok(lead, `${section.id} keeps its point in view`);
    }
  });

  test("the post studies OBJ_BG only and names the other versions only with the dataset", () => {
    // A reader meets the three versions of the dataset once, where the data is presented, and
    // every result after that is on OBJ_BG.
    const after = document.querySelectorAll("#model, #processing, #training, #results, #next");
    assert.equal(after.length, 5);
    for (const section of after) assert.doesNotMatch(section.text, /OBJ_ONLY|PB_T50_RS/, section.id);
    assert.match(document.getElementById("data").text, /we keep only OBJ_BG/);
  });

  const tableRows = (name) =>
    document
      .querySelector(`img[src$='${name}.svg']`)
      .closest("figure")
      .nextElementSibling.querySelectorAll("table")
      .map((table) =>
        table
          .querySelectorAll("tbody tr")
          .map((row) => row.querySelectorAll("th, td").map((cell) => cell.text.trim())),
      );

  test("the mistake figures' table views give the three runs' recorded numbers", () => {
    // A reader who opens "Table view" under the error-overlap or confusion-matrix figure reads the
    // counts and rates those figures draw from the study's committed aggregates.
    const { error_overlap: overlap, confusion } = partTwo;
    const percent = (share) => (share === null ? "–" : `${(share * 100).toFixed(1)} %`);
    const wrong = Object.values(overlap.objects_wrong_in_n_runs);
    const [errors] = tableRows("error-overlap");
    assert.deepEqual(
      errors.map((row) => Number(row[1])),
      [...wrong, partTwo.test_objects - wrong[0], partTwo.test_objects],
    );

    const [matrix, perClass] = tableRows("confusion-matrix");
    assert.deepEqual(
      matrix,
      confusion.classes.map((name, at) => [
        name,
        ...confusion.matrix[at].map((count) => (count ? String(count) : "")),
      ]),
    );
    assert.deepEqual(
      perClass,
      confusion.classes.map((name, at) => [
        name,
        String(confusion.test_objects_per_class[at]),
        ...confusion.accuracy_per_class_by_run.map((run) => percent(run[at])),
      ]),
    );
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
