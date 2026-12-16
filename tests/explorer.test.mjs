/**
 * Pipeline explorer checks: the blog post's 3D explorer is a built copy of the
 * pointcloud-xai viewer. It may read only its own synthetic bundles from the
 * site, never a scanned dataset point, and its provenance note must describe
 * the files served.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { listSiteFiles, readPage, siteRoot } from "./site-files.mjs";

const viewerFolder = "assets/js/pointcloud-explorer";
const explorerPage = "blog/point-cloud-classifier-part-1/explorer/index.html";
const bundleFolder = "blog/point-cloud-classifier-part-1/explorer/bundles/blog";
const read = (file) => readFileSync(path.join(siteRoot, file));
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const viewer = read(`${viewerFolder}/viewer.js`);
const viewerText = viewer.toString("utf8");
const provenance = read(`${viewerFolder}/README.md`).toString("utf8");
const bundleNames = listSiteFiles(bundleFolder)
  .map((file) => path.posix.basename(file))
  .filter((name) => name !== "index.json");

describe("pipeline explorer", () => {
  test("the viewer's only request is a same-origin read of its bundle folder", () => {
    // Nothing a visitor does in the explorer reaches another site: the one fetch call reads
    // a path built from the relative bundle folder, and the script names no other origin.
    assert.equal(viewerText.match(/\bfetch\(/g)?.length, 1, "one fetch call");
    assert.ok(viewerText.includes('"bundles/blog"'), "it fetches from the relative bundle folder");
    assert.doesNotMatch(viewerText, /\b(?:XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b/);
    const origins = viewerText.match(/(?:https?:)?\/\/[\w.-]+\.[a-z]{2,}[^\s"'`)]*/gi) ?? [];
    assert.deepEqual(
      origins.filter((url) => !url.startsWith("http://www.w3.org/")),
      [],
    );
  });

  test("the page runs the viewer from the site and offers only the published bundles", () => {
    // The page loads the built viewer, and its object menu lists exactly the bundle files served.
    const scripts = readPage(explorerPage)
      .querySelectorAll("script")
      .map((script) => script.getAttribute("src"));
    assert.deepEqual(scripts, ["../../../assets/js/pointcloud-explorer/viewer.js"]);
    const { bundles } = JSON.parse(read(`${bundleFolder}/index.json`));
    assert.deepEqual(bundles.map((name) => `${name}.json`).sort(), [...bundleNames].sort());
  });

  test("the page holds every control and panel the viewer drives", () => {
    // The page's markup is written for this site around the built viewer; a missing id would
    // leave a control dead or stop the viewer. The minified viewer names its lookup helper
    // differently in each build, so the helper is found first, then every id it is given.
    const helper = viewerText.match(/([\w$]+)=([\w$]+)=>document\.getElementById\(\2\)/)?.[1];
    assert.ok(helper, "the viewer looks elements up by id");
    const escaped = helper.replace(/\$/g, "\\$");
    const wanted = new Set(
      [...viewerText.matchAll(new RegExp(`(?<![\\w$])${escaped}\\("([^"]+)"\\)`, "g"))].map((m) => m[1]),
    );
    assert.ok(wanted.size > 10, "the viewer's ids were found");
    const page = readPage(explorerPage);
    const missing = [...wanted].filter((id) => !page.getElementById(id));
    assert.deepEqual(missing, []);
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
