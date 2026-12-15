/**
 * Detector bundle checks: the try-it box ships the extension's detector as
 * compiled output built from a private repository (tools/build-detector.mjs).
 * Visitors get the built code and its licences, never its source, and the
 * provenance note must describe the file actually served.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { listSiteFiles, siteRoot } from "./site-files.mjs";

const folder = "assets/js/detector";
const read = (file) => readFileSync(path.join(siteRoot, folder, file));
const bundle = read("detector.min.js");
const bundleText = bundle.toString("utf8");
const provenance = read("README.md").toString("utf8");
const notices = read("THIRD_PARTY_NOTICES.txt").toString("utf8");

describe("detector bundle", () => {
  test("only the bundle, its licences and its provenance note are published", () => {
    // No source file, source map or test of the private repository reaches the site.
    assert.deepEqual(listSiteFiles(folder).sort(), [
      `${folder}/README.md`,
      `${folder}/THIRD_PARTY_NOTICES.txt`,
      `${folder}/detector.min.js`,
    ]);
  });

  test("the repository holds no TypeScript source or source map", () => {
    // Only the compiled bundle leaves the private repository: no .ts, .tsx or map file is committed.
    const repository = path.resolve(siteRoot, "..");
    const tracked = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
      cwd: repository,
      encoding: "utf8",
    }).split("\n");
    assert.deepEqual(
      tracked.filter((file) => /\.(?:tsx?|map)$/.test(file)),
      [],
    );
  });

  test("the bundle exposes only the documented rules-engine interface", async () => {
    // The page can call exactly these functions; no model or private module leaks through the bundle.
    const detector = await import(pathToFileURL(path.join(siteRoot, folder, "detector.min.js")).href);
    assert.deepEqual(Object.keys(detector).sort(), [
      "addressCountries",
      "categories",
      "configure",
      "defaultSettings",
      "redact",
    ]);
  });

  test("the bundle applies no settings until the page configures it", async () => {
    // The page owns the settings: the bundle offers the extension's defaults
    // and applies whatever the Settings tab hands to configure().
    const detector = await import(pathToFileURL(path.join(siteRoot, folder, "detector.min.js")).href);
    await assert.rejects(detector.redact("ann@example.com"), /configure/i);
    detector.configure(detector.defaultSettings());
    assert.equal((await detector.redact("ann@example.com")).redacted, "[EMAIL]");
  });

  test("the bundle carries no source map, source path or comment beyond its licence banner", () => {
    // Built output only: nothing in the served file points back to, or embeds, the private source.
    assert.ok(!/sourceMappingURL|sourcesContent/.test(bundleText), "no source map");
    // The secret rules legitimately hold regular expressions such as "^/Users/...", so
    // this looks for what a build leaks: source file names, package folders, home paths.
    const sourcePath = /[\w/-]+\.tsx?\b|node_modules\/|file:\/\/|\/home\/|InsustyPromptCoach/;
    assert.equal(sourcePath.exec(bundleText)?.[0], undefined, "no source path");
    assert.ok(bundleText.startsWith("/*! "), "starts with the licence banner");
    assert.equal(bundleText.split("/*").length - 1, 1, "no other block comment");
  });

  test("the provenance note matches the served bundle", () => {
    // Anyone can tell which build of the detector the page runs.
    const sha256 = createHash("sha256").update(bundle).digest("hex");
    assert.match(provenance, new RegExp(`SHA-256 \`${sha256}\``));
    assert.match(provenance, new RegExp(`Size: ${bundle.length} bytes`));
    assert.match(provenance, /commit `[0-9a-f]{7,40}`/);
  });

  test("the licence notices cover every bundled package", () => {
    // Minifying drops licence comments, so each bundled package's licence ships beside it.
    const listed = /Bundled packages: ([^\n]+)/.exec(provenance)?.[1] ?? "";
    const packages = [...listed.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
    assert.ok(packages.length > 0, "the provenance note lists the bundled packages");
    const missing = packages.filter((name) => !notices.includes(`== ${name}/`));
    assert.deepEqual(missing, []);
    assert.match(notices, /== Betterleaks secret rules/);
  });
});
