/**
 * Privacy checks: the site promises "no tracking and no cookies", so no page or
 * image may load anything from another origin, and no page may run a script
 * that is not part of the site. The one request to another origin is the
 * try-it box's model download, which a visitor has to ask for; its worker is
 * checked in tests/private-ai.test.mjs.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { isExternal, listPages, listReferences, listSiteFiles, readPage, siteRoot } from "./site-files.mjs";

/** Elements whose URL is fetched automatically when the page loads. */
const loadingReferences = listPages().flatMap((page) =>
  listReferences(readPage(page))
    .filter(({ tag, attribute }) => !(tag === "a" && attribute === "href"))
    .map((reference) => ({ page, ...reference })),
);

describe("no third-party loading", () => {
  test("pages load stylesheets, icons, images and scripts only from the site", () => {
    // Anything fetched from another origin could track visitors.
    const external = loadingReferences.filter(({ url }) => isExternal(url) && !url.startsWith("data:"));
    assert.deepEqual(external, []);
  });

  test("pages have no inline scripts", () => {
    // Every script the site runs must be a file in the repository that review can see.
    const inlineScripts = listPages().filter((page) =>
      readPage(page)
        .querySelectorAll("script")
        .some((script) => !script.getAttribute("src")),
    );
    assert.deepEqual(inlineScripts, []);
  });

  test("images and stylesheets pull in nothing from another origin", () => {
    // An SVG or CSS file can fetch fonts or images itself; only the SVG namespace URL is allowed.
    const offenders = listSiteFiles()
      .filter((file) => file.endsWith(".svg") || file.endsWith(".css"))
      .filter((file) => {
        const text = readFileSync(path.join(siteRoot, file), "utf8");
        const urls = text.match(/(?:https?:)?\/\/[^\s"')]+/g) ?? [];
        return urls.some((url) => url !== "http://www.w3.org/2000/svg");
      });
    assert.deepEqual(offenders, []);
  });

  test("scripts send nothing anywhere and load only files of the site", () => {
    // The try-it box promises that what a visitor types never leaves the browser:
    // no script may open a connection, and every module or worker a script loads is a site file.
    // The exception is the model's worker and the built bundle it runs, which are loaded only
    // after the visitor chooses to download the model; that worker lets out nothing but
    // model file downloads (tests/private-ai.test.mjs).
    const modelWorker = "assets/js/private-ai-worker.js";
    // The point-cloud viewers (the pipeline explorer, the layer viewer, part 2's object map, <pc-view> and part 3's
    // class-pair figure, which reads its list of bundles) may use
    // fetch, and no other network API, to read their bundles: their pages' Content-Security-Policy
    // keeps that same-origin (tests/explorer.test.mjs, tests/layer-viewer.test.mjs, tests/pc-view.test.mjs).
    const bundleViewers = [
      "assets/js/pointcloud-explorer/viewer.js",
      "assets/js/pointcloud-layers/layers.js",
      "assets/js/object-map/object-map.js",
      "assets/js/pc-view/pc-view.js",
      "assets/js/class-pairs/class-pairs.js",
      // Part 3's swap player reads its scores and jumps (swap-player.json) beside its bundles.
      "assets/js/swap-player/swap-player.js",
    ];
    const modelBundle = (file) => file.startsWith("assets/js/private-ai/");
    const networkApi = /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b/g;
    // A worker is allowed only in the form whose URL can be checked: a relative path from the script.
    const siteWorker = /\bnew\s+Worker\(\s*new\s+URL\(\s*["'`]([^"'`]+)["'`]\s*,\s*import\.meta\.url\s*\)/g;
    const offenders = listSiteFiles()
      .filter((file) => file.endsWith(".js") && !modelBundle(file))
      .flatMap((file) => {
        const text = readFileSync(path.join(siteRoot, file), "utf8");
        const imports = [...text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)["'`]([^"'`]+)["'`]/g)].map(
          (match) => match[1],
        );
        const workers = [...text.matchAll(siteWorker)].map((match) => match[1]);
        const broken = [...imports, ...workers].filter(
          (url) => isExternal(url) || !existsSync(path.join(siteRoot, path.posix.dirname(file), url)),
        );
        const network =
          file === modelWorker
            ? undefined
            : text.match(networkApi)?.find((api) => !(bundleViewers.includes(file) && api === "fetch"));
        const otherWorkers = (text.match(/\b(?:Shared)?Worker\s*\(/g) ?? []).length - workers.length;
        return [
          ...broken.map((url) => ({ file, url })),
          ...(network ? [{ file, network }] : []),
          ...(otherWorkers > 0 ? [{ file, network: "a worker whose URL is not a site file" }] : []),
        ];
      });
    assert.ok(
      listSiteFiles().some((file) => file.endsWith(".js")),
      "the site has scripts to check",
    );
    assert.deepEqual(offenders, []);
  });
});
