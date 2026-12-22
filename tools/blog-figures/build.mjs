/**
 * Builds the figures of the blog posts "Explaining a 3D point-cloud classifier"
 * from committed inputs only: for part 1, the explorer's synthetic bundles and
 * the numbers in pointcloud-xai-results.json, with the three training runs'
 * mistakes from part-2-checks.json; for part 2, part-2-edge-cases.json and the
 * published map bundle; for part 3, part-3-inputs.json and part-3-inputs-scenes.json. Run
 * `node tools/blog-figures/build.mjs` after changing any of them; the tests fail when a served figure differs from this output.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { answersChangedFigure } from "./answers-changed.mjs";
import { archIdeaFigure } from "./arch-idea.mjs";
import { classChart } from "./class-chart.mjs";
import { confusionMatrixFigure } from "./confusion-matrix.mjs";
import { damageFigure } from "./damage.mjs";
import { directionsWorthFigure } from "./directions-worth.mjs";
import { openingMapFigure } from "./opening-map.mjs";
import { errorOverlapFigure } from "./error-overlap.mjs";
import { hardPartsFigure } from "./hard-parts.mjs";
import { modelDiagram } from "./model.mjs";
import { openingBundle, openingStill } from "./opening-chair.mjs";
import { resizeSketch } from "./resize-sketch.mjs";
import { pairsChart } from "./results-charts.mjs";
import { rowsChart } from "./rows-chart.mjs";
import { orderingSketch, poolingSketch, voxelSketch } from "./sketches.mjs";
import { surroundingsFigure } from "./surroundings.mjs";
import { swapSharesFigure } from "./swap-shares.mjs";
import { variantsFigure } from "./variants.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(here, "../../site");

/** Where the post, its explorer bundles and its figures live, relative to the site root. */
export const POST = "blog/point-cloud-classifier-part-1";
export const BUNDLES = `${POST}/bundles/blog`;
export const FIGURES = "assets/img/blog/point-cloud-classifier-part-1";
/** The 3D chair that opens part 1, built from the same synthetic chair. */
export const OPENING_BUNDLE = `${POST}/bundles/opening/chair.pcv`;

/** Part 2, the layer bundle its edge cases come from, and its figures. */
export const POST_2 = "blog/point-cloud-classifier-part-2";
export const EDGE_BUNDLE = `${POST_2}/bundles/layers/layers-obj_bg.json`;
export const FIGURES_2 = "assets/img/blog/point-cloud-classifier-part-2";

/** Part 3 and its figures; they come from part-3-inputs.json and part-3-inputs-scenes.json alone. */
export const POST_3 = "blog/point-cloud-classifier-part-3";
export const FIGURES_3 = "assets/img/blog/point-cloud-classifier-part-3";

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
  const checks = JSON.parse(readFileSync(path.join(here, "part-2-checks.json"), "utf8"));
  return {
    "opening-chair.svg": openingStill(chair),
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
    "confused-pairs.svg": pairsChart(results.mistakes),
    "error-overlap.svg": errorOverlapFigure(checks),
    "confusion-matrix.svg": confusionMatrixFigure(checks),
  };
}

/** @returns {Buffer} the opening chair's pcv bundle. */
export function buildOpeningBundle() {
  return openingBundle(JSON.parse(readFileSync(path.join(siteRoot, BUNDLES, "chair.json"), "utf8")));
}

/** @returns {Record<string, string>} every part-2 figure's file name and SVG text. */
export function buildPart2Figures() {
  const input = JSON.parse(readFileSync(path.join(here, "part-2-edge-cases.json"), "utf8"));
  const map = JSON.parse(readFileSync(path.join(siteRoot, EDGE_BUNDLE), "utf8"));
  return {
    "opening-map.svg": openingMapFigure(map, input),
  };
}

/** @returns {Record<string, string>} every part-3 figure's file name and SVG text. */
export function buildPart3Figures() {
  // Two files, so that neither grows past the repo's length limit: edits to the rows, then edits to the scene.
  const inputs = Object.assign(
    {},
    ...["part-3-inputs.json", "part-3-inputs-scenes.json"].map((name) =>
      JSON.parse(readFileSync(path.join(here, name), "utf8")),
    ),
  );
  return {
    "answers-changed.svg": answersChangedFigure(inputs),
    "swap-shares.svg": swapSharesFigure(inputs),
    "directions-worth.svg": directionsWorthFigure(inputs),
    "damage.svg": damageFigure(inputs),
    "surroundings.svg": surroundingsFigure(inputs),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [folder, figures] of [
    [FIGURES, buildFigures()],
    [FIGURES_2, buildPart2Figures()],
    [FIGURES_3, buildPart3Figures()],
  ]) {
    mkdirSync(path.join(siteRoot, folder), { recursive: true });
    for (const [name, svg] of Object.entries(figures)) {
      writeFileSync(path.join(siteRoot, folder, name), svg);
      console.log(`wrote ${folder}/${name}`);
    }
  }
  mkdirSync(path.dirname(path.join(siteRoot, OPENING_BUNDLE)), { recursive: true });
  writeFileSync(path.join(siteRoot, OPENING_BUNDLE), buildOpeningBundle());
  console.log(`wrote ${OPENING_BUNDLE}`);
}
