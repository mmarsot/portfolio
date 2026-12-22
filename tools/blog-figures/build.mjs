/**
 * Builds the figures of the blog posts "Explaining a 3D point-cloud classifier"
 * from committed inputs only: for part 1, the explorer's synthetic bundles and
 * the numbers in pointcloud-xai-results.json, with the three training runs'
 * mistakes from part-2-checks.json; for part 2, part-2-edge-cases.json and the
 * published map bundle; for part 3, part-3-inputs-swap.json, the swap player's swap-player.json and a sketch
 * (part-3.mjs). It also builds the figures of "Model quantization", from quantization-inputs.json
 * and a made-up example (gptq-example.mjs), and those of "Compressing GLiNER", from
 * compressing-gliner-inputs.json and made-up examples, and the picture that opens the Insusty
 * Privacy Coach project page (coach-opening.mjs). Run `node tools/blog-figures/build.mjs`
 * after changing any of them; the tests fail when a served figure differs from this output.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { archIdeaFigure } from "./arch-idea.mjs";
import { classChart } from "./class-chart.mjs";
import { memoryFigure, namesFigure, roundingFigure } from "./compressing-gliner.mjs";
import { coachOpeningFigure } from "./coach-opening.mjs";
import { confusionMatrixFigure } from "./confusion-matrix.mjs";
import { openingMapFigure } from "./opening-map.mjs";
import { errorOverlapFigure } from "./error-overlap.mjs";
import { structureFigure } from "./gliner-structure.mjs";
import { gptqExampleFigure } from "./gptq-example.mjs";
import { hardPartsFigure } from "./hard-parts.mjs";
import { modelDiagram } from "./model.mjs";
import { openingBundle, openingStill } from "./opening-chair.mjs";
import { buildPart3Figures, FIGURES_3 } from "./part-3.mjs";
import { fileToScaleFigure, layerGridFigure, recipeStepsFigure } from "./quantization.mjs";
import { resizeSketch } from "./resize-sketch.mjs";
import { pairsChart } from "./results-charts.mjs";
import { rowsChart } from "./rows-chart.mjs";
import { orderingSketch, poolingSketch, voxelSketch } from "./sketches.mjs";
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

/** The "Model quantization" post and its figures. */
export const POST_QUANTIZATION = "blog/model-quantization";
export const FIGURES_QUANTIZATION = "assets/img/blog/model-quantization";

/** The "Compressing GLiNER" post and its figures. */
export const POST_GLINER = "blog/compressing-gliner";
export const FIGURES_GLINER = "assets/img/blog/compressing-gliner";

/** The folder of the Insusty Privacy Coach project page's opening picture. */
export const FIGURES_COACH = "assets/img/projects/insusty-privacy-coach";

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

/** @returns {Record<string, string>} every figure of the "Model quantization" post. */
export function buildQuantizationFigures() {
  const inputs = JSON.parse(readFileSync(path.join(here, "quantization-inputs.json"), "utf8"));
  return {
    "file-to-scale.svg": fileToScaleFigure(inputs),
    "gptq-example.svg": gptqExampleFigure(),
    "layer-grid.svg": layerGridFigure(inputs),
    "recipe-steps.svg": recipeStepsFigure(inputs),
  };
}

/** @returns {Record<string, string>} every figure of the "Compressing GLiNER" post but its opening one, drawn in the page. */
export function buildGlinerFigures() {
  const inputs = JSON.parse(readFileSync(path.join(here, "compressing-gliner-inputs.json"), "utf8"));
  return {
    "structure.svg": structureFigure(inputs),
    "rounding.svg": roundingFigure(),
    "collapse.svg": namesFigure(inputs.collapse),
    "fix.svg": namesFigure(inputs.fix),
    "memory.svg": memoryFigure(inputs),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [folder, figures] of [
    [FIGURES, buildFigures()],
    [FIGURES_2, buildPart2Figures()],
    [FIGURES_3, buildPart3Figures()],
    [FIGURES_QUANTIZATION, buildQuantizationFigures()],
    [FIGURES_GLINER, buildGlinerFigures()],
    [FIGURES_COACH, { "opening.svg": coachOpeningFigure() }],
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
