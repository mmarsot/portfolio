/**
 * Pipeline explorer checks: part 1's data section embeds a built copy of the
 * pointcloud-xai viewer. The post may load only from the site, its bundles are
 * synthetic, never scanned dataset points, and its provenance note must
 * describe the files served.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { listSiteFiles, readPage, siteRoot } from "./site-files.mjs";

const viewerFolder = "assets/js/pointcloud-explorer";
const explorerPage = "blog/point-cloud-classifier-part-1/index.html";
const bundleFolder = "blog/point-cloud-classifier-part-1/bundles/blog";
const read = (file) => readFileSync(path.join(siteRoot, file));
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const viewer = read(`${viewerFolder}/viewer.js`);
const provenance = read(`${viewerFolder}/README.md`).toString("utf8");
const bundleNames = listSiteFiles(bundleFolder)
  .map((file) => path.posix.basename(file))
  .filter((name) => name !== "index.json");

describe("pipeline explorer", () => {
  test("the browser lets the explorer load only from the site", () => {
    // Nothing a visitor does in the explorer reaches another site: the page's policy makes the
    // browser refuse other origins, and it stands before everything the page loads.
    const elements = readPage(explorerPage).querySelectorAll("head > *");
    const policyAt = elements.findIndex(
      (element) => element.getAttribute("http-equiv") === "Content-Security-Policy",
    );
    assert.ok(policyAt >= 0, "the page has a policy");
    assert.ok(
      elements
        .slice(0, policyAt)
        .every((element) => !element.getAttribute("src") && !element.getAttribute("href")),
      "nothing loads before the policy",
    );
    const directives = Object.fromEntries(
      elements[policyAt]
        .getAttribute("content")
        .split(";")
        .map((directive) => directive.trim().split(/\s+/))
        .filter(([name]) => name)
        .map(([name, ...sources]) => [name.toLowerCase(), sources]),
    );
    assert.deepEqual(directives["connect-src"], ["'self'"]);
    assert.deepEqual(directives["default-src"], ["'self'"]);
    const otherSources = Object.values(directives)
      .flat()
      .filter((source) => source !== "'self'" && source !== "'none'");
    assert.deepEqual(otherSources, []);
  });

  test("the post runs the viewer from the site and offers only the published bundles", () => {
    // The post's step script loads the built viewer from the site, and the object menu lists
    // exactly the bundle files served. (The opening chair's viewer and scan, and the script that
    // opens figures full size, are the only other scripts, all from the site.)
    const document = readPage(explorerPage);
    const scripts = document.querySelectorAll("script").map((script) => script.getAttribute("src"));
    assert.deepEqual(scripts, [
      "../../assets/js/pipeline-steps.js",
      "../../assets/js/pc-view/pc-view.js",
      "../../assets/js/opening-scan.js",
      "../../assets/js/figure-viewer.js",
    ]);
    const viewerPath = document.getElementById("pipeline").getAttribute("data-viewer");
    assert.equal(viewerPath, "../../assets/js/pointcloud-explorer/viewer.js");
    const { bundles } = JSON.parse(read(`${bundleFolder}/index.json`));
    assert.deepEqual(bundles.map((name) => `${name}.json`).sort(), [...bundleNames].sort());
  });

  test("every published bundle is a synthetic object, never scanned data", () => {
    // ScanObjectNN may not be re-hosted: the explorer only ever serves shapes built from solids.
    assert.ok(bundleNames.length > 0, "the explorer has bundles");
    for (const name of bundleNames) {
      const bundle = JSON.parse(read(`${bundleFolder}/${name}`));
      assert.equal(bundle.format, "pointcloud-xai-explorer", name);
      assert.equal(bundle.source, "synthetic", name);
      assert.equal(bundle.label, null, `${name} carries no dataset label`);
    }
  });

  test("the provenance note matches the served viewer and bundles", () => {
    // Anyone can tell which build of the explorer the page runs, and which bundles it reads.
    assert.match(provenance, new RegExp(`SHA-256 \`${sha256(viewer)}\``));
    assert.match(provenance, new RegExp(`Size: ${viewer.length} bytes`));
    assert.match(provenance, /commit `[0-9a-f]{7,40}`/);
    for (const name of bundleNames) {
      const bytes = read(`${bundleFolder}/${name}`);
      assert.ok(
        provenance.includes(`\`${name}\`: ${bytes.length} bytes; SHA-256 \`${sha256(bytes)}\``),
        name,
      );
    }
  });

  test("the viewer ships with the licence of the code it bundles", () => {
    // Minified three.js keeps only a short banner, so its full MIT licence is served beside it.
    assert.deepEqual(listSiteFiles(viewerFolder).sort(), [
      `${viewerFolder}/README.md`,
      `${viewerFolder}/THIRD_PARTY_NOTICES.txt`,
      `${viewerFolder}/viewer.js`,
    ]);
    const notices = read(`${viewerFolder}/THIRD_PARTY_NOTICES.txt`).toString("utf8");
    assert.match(provenance, /Bundled packages: `three`/);
    assert.match(notices, /== three\/[\s\S]*The MIT License/);
  });
});
