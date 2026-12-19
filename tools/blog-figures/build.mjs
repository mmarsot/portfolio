/**
 * Builds the figures of the blog posts "Explaining a 3D point-cloud classifier"
 * from committed inputs only: for part 1, the explorer's synthetic bundles and
 * the numbers in pointcloud-xai-results.json; for part 2, its published layer
 * bundle, part-2-edge-cases.json and part-2-checks.json. Run `node tools/blog-figures/build.mjs`
 * after changing any of them; the tests fail when a served figure differs from this output.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { archIdeaFigure } from "./arch-idea.mjs";
import { classChart } from "./class-chart.mjs";
import { confusionMatrixFigure } from "./confusion-matrix.mjs";
import { edgeMapsFigure, edgeVotesFigure } from "./edge-cases.mjs";
import { errorOverlapFigure } from "./error-overlap.mjs";
import { hardPartsFigure } from "./hard-parts.mjs";
import { modelDiagram } from "./model.mjs";
import { problemFigure } from "./problem.mjs";
import { reliabilityFigure } from "./reliability.mjs";
import { resizeSketch } from "./resize-sketch.mjs";
import { pairsChart, scoresChart, splitChart } from "./results-charts.mjs";
import { rowsChart } from "./rows-chart.mjs";
import { setSizesFigure } from "./set-sizes.mjs";
import { orderingSketch, poolingSketch, voxelSketch } from "./sketches.mjs";
import { variantsFigure } from "./variants.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(here, "../../site");

/** Where the post, its explorer bundles and its figures live, relative to the site root. */
export const POST = "blog/point-cloud-classifier-part-1";
export const BUNDLES = `${POST}/bundles/blog`;
export const FIGURES = "assets/img/blog/point-cloud-classifier-part-1";

/** Part 2, the layer bundle its edge cases come from, and its figures. */
export const POST_2 = "blog/point-cloud-classifier-part-2";
export const EDGE_BUNDLE = `${POST_2}/bundles/layers/layers-obj_bg.json`;
export const FIGURES_2 = "assets/img/blog/point-cloud-classifier-part-2";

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
  const chair = JSON.parse(readFileSync(path.join(siteRoot, BUNDLES, "chair.json"), "utf8"));
  return {
    "problem.svg": problemFigure(chair),
    "hard-parts.svg": hardPartsFigure(),
    "classes.svg": classChart(results.classCounts.classes),
    "variants.svg": variantsFigure(chair),
    "arch-idea.svg": archIdeaFigure(),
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

/** @returns {Record<string, string>} every part-2 figure's file name and SVG text. */
export function buildPart2Figures() {
  const bundle = JSON.parse(readFileSync(path.join(siteRoot, EDGE_BUNDLE), "utf8"));
  const input = JSON.parse(readFileSync(path.join(here, "part-2-edge-cases.json"), "utf8"));
  const checks = JSON.parse(readFileSync(path.join(here, "part-2-checks.json"), "utf8"));
  return {
    "edge-maps.svg": edgeMapsFigure(bundle, input),
    "edge-votes.svg": edgeVotesFigure(input),
    "error-overlap.svg": errorOverlapFigure(checks),
    "confusion-matrix.svg": confusionMatrixFigure(checks),
    "reliability.svg": reliabilityFigure(checks),
    "set-sizes.svg": setSizesFigure(checks),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [folder, figures] of [
    [FIGURES, buildFigures()],
    [FIGURES_2, buildPart2Figures()],
  ]) {
    for (const [name, svg] of Object.entries(figures)) {
      writeFileSync(path.join(siteRoot, folder, name), svg);
      console.log(`wrote ${folder}/${name}`);
    }
  }
}
