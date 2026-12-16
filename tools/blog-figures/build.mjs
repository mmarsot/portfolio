/**
 * Builds the figures of the blog post "Explaining a 3D point-cloud classifier,
 * part 1" from committed inputs only: the explorer's synthetic bundles and the
 * numbers in pointcloud-xai-results.json. Run `node tools/blog-figures/build.mjs`
 * after changing either; the tests fail when a served figure differs from this output.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { modelDiagram } from "./model.mjs";
import { resizeSketch } from "./resize-sketch.mjs";
import { pairsChart, scoresChart, splitChart } from "./results-charts.mjs";
import { rowsChart } from "./rows-chart.mjs";
import { orderingSketch, poolingSketch, voxelSketch } from "./sketches.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(here, "../../site");

/** Where the post, its explorer bundles and its figures live, relative to the site root. */
export const POST = "blog/point-cloud-classifier-part-1";
export const BUNDLES = `${POST}/explorer/bundles/blog`;
export const FIGURES = "assets/img/blog/point-cloud-classifier-part-1";

/** The objects drawn in the rows chart, in series order. */
const OBJECTS = ["chair", "table", "mug"];

/**
 * Row counts of one synthetic bundle with the training settings: stored up axis, no stretch,
 * 1 cm voxels. The first entry is the input point count.
 * @param {string} name - bundle name.
 * @returns {number[]} input points, rows after the voxels, rows after each pooling level.
 */
export function bundleRows(name) {
  const bundle = JSON.parse(readFileSync(path.join(siteRoot, BUNDLES, `${name}.json`), "utf8"));
  const stages = bundle.voxels["stored/off/1"];
  const rows = (key) => bundle.arrays[key].shape[0];
  return [bundle.points, rows(stages.picked), ...stages.levels.map((level) => rows(level.cells))];
}

/** @returns {Record<string, string>} every figure's file name and SVG text. */
export function buildFigures() {
  const results = JSON.parse(readFileSync(path.join(here, "pointcloud-xai-results.json"), "utf8"));
  const objects = OBJECTS.map((name) => ({ name, rows: bundleRows(name) }));
  return {
    "resize.svg": resizeSketch(),
    "voxels.svg": voxelSketch(),
    "ordering.svg": orderingSketch(),
    "pooling.svg": poolingSketch(),
    "rows-per-level.svg": rowsChart(objects),
    "model.svg": modelDiagram(objects[0].rows.slice(1)),
    "scores.svg": scoresChart(results.scores),
    "split.svg": splitChart(results.pbSplit),
    "confused-pairs.svg": pairsChart(results.confusedPairs),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [name, svg] of Object.entries(buildFigures())) {
    writeFileSync(path.join(siteRoot, FIGURES, name), svg);
    console.log(`wrote ${FIGURES}/${name}`);
  }
}
