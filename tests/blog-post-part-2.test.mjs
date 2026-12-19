/**
 * Checks of the blog post "Explaining a 3D point-cloud classifier, part 2":
 * its edge-case figures are what the figure generator draws from committed
 * inputs, each edge case is a real object of its stated class on the published
 * maps, and real scans appear only as twelve credited objects with still twins.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { parse } from "node-html-parser";
import { fileURLToPath } from "node:url";
import { buildPart2Figures, EDGE_BUNDLE, FIGURES_2, POST_2 } from "../tools/blog-figures/build.mjs";
import { decodeArray } from "../tools/blog-figures/edge-cases.mjs";
import { edgeTables } from "../tools/blog-figures/part-2-edge-tables.mjs";
import { listSiteFiles, readPage, resolveToFile, siteRoot } from "./site-files.mjs";

const page = `${POST_2}/index.html`;
const RENDERS = "assets/img/blog/scanobjectnn-renders";
const DATASET_PAGE = "https://hkust-vgd.github.io/scanobjectnn/";
const document = readPage(page);

const OBJECTS = `${POST_2}/bundles/objects`;
const objectBundles = () => listSiteFiles(OBJECTS).filter((name) => name.endsWith(".pcv"));
const checks = JSON.parse(
  readFileSync(new URL("../tools/blog-figures/part-2-checks.json", import.meta.url), "utf8"),
);
const percent = (share) => (share === null ? "–" : `${(share * 100).toFixed(1)} %`);
const bundle = JSON.parse(readFileSync(path.join(siteRoot, EDGE_BUNDLE), "utf8"));
const input = JSON.parse(
  readFileSync(
    path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../tools/blog-figures/part-2-edge-cases.json",
    ),
    "utf8",
  ),
);

describe("blog post, part 2", () => {
  test("the edge-case figures are rebuilt byte for byte from the committed inputs", () => {
    // A figure's dots and votes come from the published map bundle and the committed edge-case
    // file, never from a hand edit: re-running tools/blog-figures/build.mjs gives the served files.
    const built = buildPart2Figures();
    const served = listSiteFiles(FIGURES_2).filter((file) => file.endsWith(".svg"));
    assert.deepEqual(served.map((file) => path.posix.basename(file)).sort(), Object.keys(built).sort());
    for (const [name, svg] of Object.entries(built)) {
      assert.equal(readFileSync(path.join(siteRoot, FIGURES_2, name), "utf8"), svg, name);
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
      Object.keys(buildPart2Figures()).sort(),
    );
  });

  const tableView = (figure) => figure.querySelector("details.table-view") ?? figure.nextElementSibling;

  test("every figure has a table view with its exact numbers", () => {
    // A reader who cannot read a picture (or wants the numbers) opens "Table view" right under
    // each figure; for the two edge-case figures the tables are the ones the generator computes
    // from the figures' own data, so picture and numbers cannot drift apart.
    const cells = (html) =>
      parse(html)
        .querySelectorAll("td, th")
        .map((cell) => cell.text.replace(/\s+/g, " ").trim());
    const views = document.querySelectorAll("figure").flatMap((figure) => {
      const svg = figure.querySelector("img[src$='.svg']");
      if (!svg) return [];
      const view = tableView(figure);
      assert.ok(view?.matches("details.table-view"), `${svg.getAttribute("src")} has a table view`);
      assert.ok(view.querySelector("table"), `${svg.getAttribute("src")}'s table view holds a table`);
      return [[path.posix.basename(svg.getAttribute("src")), view]];
    });
    assert.equal(views.length, Object.keys(buildPart2Figures()).length);
    const tables = edgeTables();
    const shown = Object.fromEntries(views);
    assert.deepEqual(cells(shown["edge-maps.svg"].toString()), cells(tables.maps));
    assert.deepEqual(cells(shown["edge-votes.svg"].toString()), cells(tables.votes));
  });

  test("the checking figures' table views give the study's numbers", () => {
    // A reader who opens "Table view" under the error, confusion, reliability or set-size figure
    // reads the same counts and rates the figure draws from the study's committed aggregates.
    const rows = (name) =>
      tableView(document.querySelector(`img[src$='${name}.svg']`).closest("figure"))
        .querySelectorAll("table")
        .map((table) =>
          table
            .querySelectorAll("tbody tr")
            .map((row) => row.querySelectorAll("th, td").map((cell) => cell.text.trim())),
        );
    const { error_overlap: overlap, confusion, reliability, set_sizes: sets } = checks;

    const wrong = Object.values(overlap.objects_wrong_in_n_runs);
    const [errors] = rows("error-overlap");
    assert.deepEqual(
      errors.map((row) => Number(row[1])),
      [...wrong, checks.test_objects - wrong[0], checks.test_objects],
    );

    const [matrix, perClass] = rows("confusion-matrix");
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

    assert.deepEqual(
      rows("reliability"),
      [reliability.bins_before_temperature_fix, reliability.bins_after_temperature_fix].map((bins) =>
        bins.map((bin) => [
          `${Math.round(bin.low * 100)} to ${Math.round(bin.high * 100)} %`,
          String(bin.count),
          percent(bin.mean_confidence),
          percent(bin.accuracy),
        ]),
      ),
    );

    const [sizes] = rows("set-sizes");
    assert.deepEqual(
      sizes.map((row) => row.slice(1).map(Number)),
      Object.values(sets.sizes).map((size) => [
        size.contains_true,
        size.misses_true,
        size.contains_true + size.misses_true,
      ]),
    );
  });

  test("each ringed edge case is an object of its stated class on every published map", () => {
    // A reader who finds a ringed case in the layer viewer lands on a dot of the class the post
    // names, at every layer and in both networks: the cases are not drawn by hand.
    const labels = decodeArray(bundle.arrays[bundle.labels]).map((label) => bundle.classes[label].name);
    assert.ok(input.cases.length >= 3 && input.cases.length <= 6, "a few edge cases, not a sample");
    for (const edge of input.cases) {
      for (const state of bundle.states) {
        bundle.layers.forEach((layer, index) => {
          const positions = decodeArray(bundle.arrays[layer[state].positions]);
          const [x, y] = edge.map[state][index];
          const match = labels.findIndex(
            (name, object) =>
              name === edge.true &&
              Math.abs(positions[2 * object] - x) < 1e-3 &&
              Math.abs(positions[2 * object + 1] - y) < 1e-3,
          );
          assert.ok(match >= 0, `${edge.id} at ${state}/${layer.key}`);
        });
      }
    }
  });

  test("the edge cases are named by neutral ids, never by a place in the dataset", () => {
    // The committed edge-case file names objects only as edge-1, edge-1-same and so on, so nothing
    // in the post or its inputs points back to a row or file of the dataset.
    for (const edge of input.cases) {
      assert.match(edge.id, /^edge-\d+$/);
      assert.equal(edge.neighbours.same.id, `${edge.id}-same`);
      assert.equal(edge.neighbours.other.id, `${edge.id}-other`);
    }
    const text = JSON.stringify(input);
    assert.doesNotMatch(text, /"(row|index|indices|name|path|url)"\s*:/i);
    assert.doesNotMatch(text, /test-\d|training-\d|\.h5|https?:/i);
  });

  test("the layer viewer's objects are not listed in the dataset's order", () => {
    // A dot's place in a published bundle must not give away its place in the dataset's test file.
    // The ScanObjectNN files list their objects class by class (about 98 % of neighbouring objects
    // share a class there), while a random order gives about 8 %: a bundle above 25 % still
    // follows a class-sorted order and could be lined up with the dataset file.
    const bundles = listSiteFiles(`${POST_2}/bundles/layers`)
      .map((file) => [file, JSON.parse(readFileSync(path.join(siteRoot, file), "utf8"))])
      .filter(([, json]) => json.format === "pointcloud-xai-layers");
    assert.ok(bundles.length > 0, "the post serves layer bundles");
    for (const [file, json] of bundles) {
      const labels = decodeArray(json.arrays[json.labels]);
      const sameAsNext = labels.slice(1).filter((label, at) => label === labels[at]).length;
      assert.ok(sameAsNext / (labels.length - 1) < 0.25, `${file} keeps a class-sorted order`);
    }
  });

  test("real scans appear only as twelve credited objects, each with a still twin", () => {
    // Visitors may turn a few chosen real objects, never download a scan: at most twelve bundles,
    // each named by a neutral id that matches a render, and every viewer keeps its still picture
    // (alt text and a credit linking the dataset's page) for readers without JavaScript.
    const files = [...listSiteFiles(POST_2), ...listSiteFiles(FIGURES_2)];
    for (const file of files.filter((name) => name.endsWith(".json"))) {
      const format = JSON.parse(readFileSync(path.join(siteRoot, file), "utf8")).format;
      assert.notEqual(format, "pointcloud-xai-explorer", file);
    }
    assert.deepEqual(
      files.filter((name) => name.endsWith(".html")),
      [page],
    );
    assert.equal(document.querySelectorAll("a[href*='explorer']").length, 0);

    const expected = input.cases.flatMap((edge) => [
      edge.id,
      edge.neighbours.same.id,
      edge.neighbours.other.id,
    ]);
    const renders = listSiteFiles(RENDERS).filter((name) => !name.endsWith("NOTICE.md"));
    assert.deepEqual(
      renders.map((name) => path.posix.basename(name)).sort(),
      expected.map((id) => `${id}.webp`).sort(),
    );
    assert.equal(expected.length, 12);
    assert.deepEqual(
      objectBundles()
        .map((file) => path.posix.basename(file, ".pcv"))
        .sort(),
      [...expected].sort(),
    );
    const viewers = document.querySelectorAll("pc-view");
    assert.deepEqual(
      viewers.map((viewer) => resolveToFile(page, viewer.getAttribute("src"))).sort(),
      expected.map((id) => `${OBJECTS}/${id}.pcv`).sort(),
    );
    for (const viewer of viewers) {
      const still = viewer.querySelector("img");
      assert.ok(still?.getAttribute("alt")?.trim(), `${viewer.getAttribute("src")} has a still twin`);
      assert.equal(
        resolveToFile(page, still.getAttribute("src")),
        `${RENDERS}/${path.posix.basename(viewer.getAttribute("src"), ".pcv")}.webp`,
        "the still is a render of the same object",
      );
      const credit = viewer.parentNode.querySelector("figcaption a");
      assert.equal(credit?.getAttribute("href"), DATASET_PAGE, viewer.getAttribute("src"));
    }
    const shown = document
      .querySelectorAll("img")
      .filter((img) => resolveToFile(page, img.getAttribute("src")).startsWith(`${RENDERS}/`));
    assert.deepEqual(shown.map((img) => resolveToFile(page, img.getAttribute("src"))).sort(), renders.sort());
    const html = document.toString();
    assert.ok(html.indexOf(DATASET_PAGE) < html.indexOf(RENDERS), "the terms come before the first render");
  });

  test("each object bundle holds one chosen object, small and in the viewer's own format", () => {
    // A bundle holds real points: about two thousand quantised points of one chosen object. It must
    // stay that small (below 40 kB) and in the viewer's binary format, so the post never serves a
    // dataset file or more of a scan than a picture needs.
    const bundles = objectBundles();
    for (const file of bundles) {
      const bytes = readFileSync(path.join(siteRoot, file));
      assert.ok(bytes.length < 40_000, `${file} is ${bytes.length} bytes`);
      assert.equal(bytes.subarray(0, 3).toString("latin1"), "PCV", `${file} is a pcv bundle`);
    }
  });

  test("the renders' notice quotes the dataset's terms and keeps them out of the repo's licence", () => {
    // Anyone reusing the repository learns that the renders follow ScanObjectNN's terms, in the
    // terms' own words, and where to find them; no page links the dataset's form or its files.
    const notice = readFileSync(path.join(siteRoot, RENDERS, "NOTICE.md"), "utf8");
    assert.match(notice, /only for non-commercial research and\s+(>\s*)?educational purposes/);
    assert.match(notice, /No licence of this repository covers them/);
    assert.ok(notice.includes(DATASET_PAGE));
    const readme = readFileSync(path.join(siteRoot, "..", "README.md"), "utf8");
    assert.ok(readme.includes(`site/${RENDERS}/NOTICE.md`));
    for (const file of listSiteFiles("").filter((name) => /\.(html|md|json|js|css)$/.test(name))) {
      assert.doesNotMatch(
        readFileSync(path.join(siteRoot, file), "utf8"),
        /forms\.gle|docs\.google\.com\/forms/,
        file,
      );
    }
  });
});
