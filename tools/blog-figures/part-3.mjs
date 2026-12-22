/**
 * The figures of part 3 ("which points matter, for which class?"). The page puts the first
 * training run in front, so the removal curve draws that run alone and the credit-by-zone chart shows
 * it as the main mark beside the other two; the swap-score chart and the swap-jumps strip are the
 * swap player's drawings for its default region, from the player's own data (the page's
 * bundles/objects/swap-player.json); the CAA diagram is a sketch of how that heatmap is made, and
 * draws no data. The other two charts read part-3-inputs-swap.json.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { caaProcessFigure } from "./caa-process.mjs";
import { leadRunZonesFigure } from "./first-run-counts.mjs";
import { firstRunRemovalFigure } from "./first-run-curves.mjs";
import { swapJumpsFigure, swapScoreFigure } from "./swap-score.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));

/** Part 3 and its figures, relative to the site root. */
export const POST_3 = "blog/point-cloud-classifier-part-3";
export const FIGURES_3 = "assets/img/blog/point-cloud-classifier-part-3";

/** @returns {Record<string, string>} every figure's file name and SVG text for part 3. */
export function buildPart3Figures() {
  const read = (name) => JSON.parse(readFileSync(path.join(here, name), "utf8"));
  const swap = read("part-3-inputs-swap.json");
  const player = JSON.parse(
    readFileSync(path.join(here, "../../site", POST_3, "bundles/objects/swap-player.json"), "utf8"),
  );
  return {
    "removal-curve.svg": firstRunRemovalFigure(swap),
    "credit-by-zone.svg": leadRunZonesFigure(swap),
    "caa-process.svg": caaProcessFigure(),
    "swap-score.svg": swapScoreFigure(player),
    "swap-jumps.svg": swapJumpsFigure(player),
  };
}
