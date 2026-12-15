/**
 * Bundle checks: the try-it box ships the extension's detector, and its
 * on-device model runtime, as compiled output built from a private repository
 * (tools/build-detector.mjs). Visitors get the built code and its licences,
 * never its source, and each provenance note must describe the files served.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { listSiteFiles, siteRoot } from "./site-files.mjs";

const RULES_INTERFACE = ["addressCountries", "categories", "configure", "defaultSettings", "redact"];
const RUNTIME_FILES = ["ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"];
const bundles = [
  { folder: "assets/js/detector", file: "detector.min.js", exports: RULES_INTERFACE, runtime: [] },
  {
    folder: "assets/js/private-ai",
    file: "private-ai.min.js",
    exports: [...RULES_INTERFACE, "labels", "loadModel", "model", "modelHost"].sort(),
    runtime: RUNTIME_FILES,
  },
];

/**
 * What a build leaks from the private checkout (the secret rules legitimately
 * hold patterns such as "^/Users/..."): TypeScript file names, home
 * or file paths, the repository's name. Third-party code bundled as published
 * carries a few look-alikes, allowed by name: Emscripten's virtual home
 * (/home/web_user), its test for file:// URLs, and the module ids
 * transformers.js keeps for its own dependencies (./node_modules/@huggingface/).
 */
const sourcePath =
  /[\w/-]+\.tsx?\b|(?<!\.\/)node_modules\/(?!@huggingface\/)|file:\/\/(?!")|\/home\/(?!web_user\b)|InsustyPromptCoach/;
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

describe("built bundles", () => {
  test("the repository holds no TypeScript source or source map", () => {
    // Only compiled bundles leave the private repository: no .ts, .tsx or map file is committed.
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

  for (const { folder, file, exports, runtime } of bundles) {
    const read = (name) => readFileSync(path.join(siteRoot, folder, name));
    const bundle = read(file);
    const bundleText = bundle.toString("utf8");
    const provenance = read("README.md").toString("utf8");
    const load = () => import(pathToFileURL(path.join(siteRoot, folder, file)).href);

    describe(file, () => {
      test("only the bundle, its runtime files, its licences and its provenance note are published", () => {
        // No source file, source map or test of the private repository reaches the site.
        assert.deepEqual(
          listSiteFiles(folder).sort(),
          ["README.md", "THIRD_PARTY_NOTICES.txt", file, ...runtime]
            .map((name) => `${folder}/${name}`)
            .sort(),
        );
      });

      test("the bundle exposes only its documented interface", async () => {
        // The page can call exactly these; no other private module leaks through the bundle.
        assert.deepEqual(Object.keys(await load()).sort(), exports);
      });

      test("the bundle carries no source map, source path or comment beyond its licence banner", () => {
        // Built output only: nothing in the served file points back to, or embeds, the private source.
        assert.ok(!/sourceMappingURL|sourcesContent/.test(bundleText), "no source map");
        assert.equal(sourcePath.exec(bundleText)?.[0], undefined, "no source path");
        assert.ok(bundleText.startsWith("/*! "), "starts with the licence banner");
        assert.equal(bundleText.split("/*!").length - 1, 1, "one licence banner");
        assert.equal(bundleText.split("/**").length - 1, 0, "no doc comment");
      });

      test("the provenance note matches the served files", () => {
        // Anyone can tell which build the page runs, down to the runtime files beside it.
        assert.match(provenance, new RegExp(`SHA-256 \`${sha256(bundle)}\``));
        assert.match(provenance, new RegExp(`Size: ${bundle.length} bytes`));
        assert.match(provenance, /commit `[0-9a-f]{7,40}`/);
        for (const name of runtime) {
          const bytes = read(name);
          assert.ok(
            provenance.includes(`\`${name}\`: ${bytes.length} bytes; SHA-256 \`${sha256(bytes)}\``),
            name,
          );
        }
      });

      test("the licence notices cover every bundled package", () => {
        // Minifying drops licence comments, so each bundled package's licence ships beside it.
        const notices = read("THIRD_PARTY_NOTICES.txt").toString("utf8");
        const listed = /Bundled packages: ([^\n]+)/.exec(provenance)?.[1] ?? "";
        const packages = [...listed.matchAll(/`([^`]+)`/g)].map((match) => match[1]);
        assert.ok(packages.length > 0, "the provenance note lists the bundled packages");
        assert.deepEqual(
          packages.filter((name) => !notices.includes(`== ${name}/`)),
          [],
        );
        assert.match(notices, /== Betterleaks secret rules/);
      });
    });
  }

  test("the rules bundle applies no settings until the page configures it", async () => {
    // The page owns the settings: the bundle offers the extension's defaults
    // and applies whatever the Settings tab hands to configure().
    const detector = await import(
      pathToFileURL(path.join(siteRoot, "assets/js/detector/detector.min.js")).href
    );
    await assert.rejects(detector.redact("ann@example.com"), /configure/i);
    detector.configure(detector.defaultSettings());
    assert.equal((await detector.redact("ann@example.com")).redacted, "[EMAIL]");
  });
});
