/**
 * Checks of part 3 ("which points matter, for which class?"): its charts are what the
 * generator draws from the committed inputs, the page shows each chart with a table view (the CAA
 * sketch, which draws no data, has none), and it loads no chart from another part's folder.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { buildPart3Figures, FIGURES_3, POST_3 } from "../tools/blog-figures/part-3.mjs";
import { listSiteFiles, readPage, siteRoot } from "./site-files.mjs";

const document = readPage(`${POST_3}/index.html`);
/** The one figure that sketches a method and draws no data: its alt text says it all, so it has no table view. */
const SKETCH = "caa-process.svg";
/**
 * Charts shown without a table view by the owner's choice, each with the numbers its alt text must
 * give: the removal curve's regions to halfway in the map's order and in random order (the
 * prose's 8 and 18), the swap player's switch places, jumps and credit for its default region.
 */
const WITHOUT_TABLE = {
  "removal-curve.svg": ["8", "18"],
  "swap-score.svg": ["32", "9th", "2nd"],
  "swap-jumps.svg": ["64", "+0.25", "+1.70", "0.97"],
};

describe("blog post, part 3", () => {
  test("the figures are rebuilt byte for byte from the committed inputs", () => {
    // A chart's numbers come from the committed inputs, never from a hand edit: re-running
    // tools/blog-figures/build.mjs gives the served files.
    const built = buildPart3Figures();
    const served = listSiteFiles(FIGURES_3).filter((file) => file.endsWith(".svg"));
    assert.deepEqual(served.map((file) => path.posix.basename(file)).sort(), Object.keys(built).sort());
    for (const [name, svg] of Object.entries(built)) {
      assert.equal(readFileSync(path.join(siteRoot, FIGURES_3, name), "utf8"), svg, name);
    }
  });

  test("the post shows every generated chart from its own folder, each with a table view or a reading alt", () => {
    // A reader who cannot read a picture opens "Table view" right under it; no chart is built and
    // left unused, and none is borrowed from a live page of another part. The sketch holds no
    // numbers, so a table view under it would only repeat its alt text. The owner removed the table
    // views of the swap player (its numbers are live text beside its viewers) and of the removal
    // curve; for those the alt text must state the chart's reading with its key numbers instead.
    const shown = [];
    for (const image of document.querySelectorAll("figure img[src$='.svg']")) {
      const source = image.getAttribute("src");
      const name = path.posix.basename(source);
      assert.ok(source.includes(FIGURES_3), `${source} comes from the page's own folder`);
      shown.push(name);
      const alt = image.getAttribute("alt")?.trim() ?? "";
      assert.ok(alt.length > 40, `${source} has alt text`);
      const view = image.closest("figure").nextElementSibling;
      if (name === SKETCH || name in WITHOUT_TABLE) {
        assert.ok(!view?.matches("details.table-view"), `${source} has no table view`);
        for (const number of WITHOUT_TABLE[name] ?? []) {
          assert.match(
            alt,
            new RegExp(`(^|[^\\d.])${number.replace(/[.+]/g, "\\$&")}(?!\\d|\\.\\d)`),
            `${name}'s alt gives ${number}`,
          );
        }
        continue;
      }
      assert.ok(view?.matches("details.table-view"), `${source} has a table view`);
      assert.ok(view.querySelector("td"), `${source}'s table view holds its numbers`);
    }
    assert.deepEqual(shown.sort(), Object.keys(buildPart3Figures()).sort());
  });

  test("the CAA sketch keeps its purple and orange ends readable on a dark page", () => {
    // The sketch draws the page's purple-to-orange ramp, which the shared dark style does not know:
    // without its own twins, those marks would keep their light-theme colours on a dark page.
    const sketch = buildPart3Figures()[SKETCH];
    const dark = sketch.slice(sketch.lastIndexOf("@media (prefers-color-scheme: dark)"));
    for (const fill of new Set(sketch.match(/fill="#[0-9a-f]{6}"/g))) {
      assert.match(sketch, new RegExp(`\\[${fill}\\]\\{fill:#`), `${fill} has a dark twin`);
    }
    assert.ok(dark.includes("#c2a5f0") && dark.includes("#ff9a5c"), "the ends turn light purple and orange");
  });

  test("the CAA sketch shows how the heatmap is made, in two steps and without adding the direction", () => {
    // The owner asked for the heatmap's two steps, the direction and the projection of a scan on it;
    // the page does not add the direction to a scan, so the sketch must not show it.
    const sketch = buildPart3Figures()[SKETCH];
    for (const title of ["Direction", "Project"]) {
      assert.ok(sketch.includes(`>${title}</text>`), `the sketch has a ${title} panel`);
    }
    assert.doesNotMatch(sketch, /push|steer/i);
  });

  test("the charts say background, never surroundings", () => {
    // The series calls what lies around the object its background; a chart must not use another word.
    for (const svg of Object.values(buildPart3Figures())) {
      assert.doesNotMatch(svg, /surroundings/i);
    }
  });

  test("the swap-score chart draws its two orders alike and one region's switch thick in both, in an accent that turns light on a dark page", () => {
    // The owner asked how a swap becomes a credit: the chart's point is the same region jumping by
    // two different amounts, so both thick steps must be drawn, in a colour that stays readable in dark mode.
    const chart = buildPart3Figures()["swap-score.svg"];
    const accent = chart.match(/<line [^>]*stroke="(#[0-9a-f]{6})" stroke-width="6"/)?.[1];
    assert.ok(accent, "the chart draws a thick step");
    assert.equal(
      chart.match(new RegExp(`stroke="${accent}" stroke-width="6"`, "g")).length,
      2,
      "one per order",
    );
    assert.match(chart, new RegExp(`\\[stroke="${accent}"\\]\\{stroke:#`), "the accent has a dark twin");
    // The owner's note: a solid and a dashed line made one order look more important. Both orders'
    // score lines are drawn alike, in their own panels.
    const lines = [...chart.matchAll(/<path d="M[^"]*"([^>]*)\/>/g)].map((match) => match[1]);
    assert.equal(lines.length, 2, "one score line per order");
    assert.equal(lines[0], lines[1], "drawn alike");
    assert.doesNotMatch(lines[0], /dasharray/);
  });
});
