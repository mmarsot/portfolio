#!/usr/bin/env node
/**
 * Rebuilds the try-it box's two bundles from a checkout of the private
 * InsustyPromptCoach repository:
 *
 *   node tools/build-detector.mjs <checkout> <commit>
 *
 * The checkout needs its node_modules installed. Only built output is written
 * to the site: site/assets/js/detector/ (the rule-based detection and
 * redaction) and site/assets/js/private-ai/ (the same with the extension's
 * on-device model runtime, plus onnxruntime-web's WebAssembly and loader), each with
 * the licence notices of what it bundles and a provenance note. No source,
 * source map or test leaves the checkout, so CI never needs the private
 * repository. The entries are in tools/detector-entries.mjs.
 */
import { createHash } from "node:crypto";
import { copyFile, readFile, rm, mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { privateAiEntry, rulesEntry } from "./detector-entries.mjs";

const [checkoutArgument, commit] = process.argv.slice(2);
if (!checkoutArgument || !/^[0-9a-f]{7,40}$/.test(commit ?? "")) {
  console.error("usage: node tools/build-detector.mjs <InsustyPromptCoach checkout> <commit sha>");
  process.exit(2);
}
const checkout = path.resolve(checkoutArgument);
const scripts = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site/assets/js");

// The checkout's own esbuild, at the version its lockfile pins, so the
// portfolio needs no bundler of its own.
const require = createRequire(path.join(checkout, "package.json"));
const esbuild = require("esbuild");
const checkoutModule = (file) => import(pathToFileURL(path.join(checkout, file)).href);
const licences = await checkoutModule("scripts/bundle-licenses.mjs");
const { DEFAULT_MODEL_HOST } = await checkoutModule("scripts/bundle-options.mjs");
const sha256Of = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Bundles one entry, minified with no source map, and writes its licence notices. */
async function bundle({ folder, file, entry, banner, define, alias }) {
  const outputFolder = path.join(scripts, folder);
  await rm(outputFolder, { recursive: true, force: true });
  await mkdir(outputFolder, { recursive: true });
  const bundleFile = path.join(outputFolder, file);
  const result = await esbuild.build({
    stdin: { contents: entry, resolveDir: checkout, sourcefile: "entry.ts", loader: "ts" },
    absWorkingDir: checkout,
    outfile: bundleFile,
    bundle: true,
    format: "esm",
    platform: "browser",
    target: "es2022",
    minify: true,
    sourcemap: false,
    // The only comment kept: where the licences of the bundled packages are.
    legalComments: "none",
    banner: { js: `/*! ${banner}, built output. Licences: THIRD_PARTY_NOTICES.txt */` },
    charset: "utf8",
    define,
    alias,
    metafile: true,
    logLevel: "warning",
  });

  // Minifying drops licence comments, so every bundled package's licence and
  // notice files go in one notices file, as the extension's build does.
  const packages = licences.bundledPackages([result.metafile]).map((name) => path.join(checkout, name));
  const { copies, missing } = await licences.licenseCopies(packages, {
    vendored: path.join(checkout, "third-party-licenses"),
  });
  if (missing.length) throw new Error(`no licence file for: ${missing.join(", ")}`);
  const extensionNotices = await readFile(path.join(checkout, "THIRD_PARTY_NOTICES.md"), "utf8");
  const betterleaks = /## Betterleaks secret rules[\s\S]*?```\n([\s\S]*?)```/.exec(extensionNotices);
  if (!betterleaks) throw new Error("Betterleaks licence not found in THIRD_PARTY_NOTICES.md");
  const sections = [
    `Third-party notices for ${file}\n\nThe bundle includes the following work. Each section names a package\n(or rule set) and gives its licence and notice files verbatim.`,
    `== Betterleaks secret rules (https://github.com/betterleaks/betterleaks)\nThe secret rules are translated from Betterleaks' rule set.\n\n${betterleaks[1].trim()}`,
  ];
  for (const { from, to } of copies) sections.push(`== ${to}\n\n${(await readFile(from, "utf8")).trim()}`);
  await writeFile(path.join(outputFolder, "THIRD_PARTY_NOTICES.txt"), `${sections.join("\n\n")}\n`);

  const bytes = await readFile(bundleFile);
  const packageList = [...new Set(copies.map(({ to }) => to.split("/").slice(0, -1).join("/")))];
  console.log(`${folder}/${file}: ${bytes.length} bytes, sha256 ${sha256Of(bytes)}`);
  return { outputFolder, provenance: provenanceOf(file, bytes, packageList) };
}

/** The provenance lines of a bundle's README. */
const provenanceOf = (file, bytes, packageList) => `## Provenance

- Source: the private repository \`InsustyPromptCoach\`, commit \`${commit}\`.
- Built with: \`node tools/build-detector.mjs <checkout> ${commit}\` (esbuild
  ${esbuild.version}, minified, no source map).
- Size: ${bytes.length} bytes; SHA-256 \`${sha256Of(bytes)}\`.
- Bundled packages: ${packageList.map((name) => `\`${name}\``).join(", ")}.
`;

const rules = await bundle({
  folder: "detector",
  file: "detector.min.js",
  entry: rulesEntry(commit),
  banner: "Insusty Privacy Coach rule-based detector",
});
await writeFile(
  path.join(rules.outputFolder, "README.md"),
  `# Detector bundle

Built output, not source: do not edit these files by hand.

- \`detector.min.js\`: the rule-based detection and redaction of Insusty
  Privacy Coach, as one minified ES module for the try-it box
  (\`../detector-worker.js\`). It exports \`categories\`, \`addressCountries\`,
  \`defaultSettings()\` (the extension's defaults), \`configure(settings)\` and
  \`redact(text)\`. Private AI (the on-device model) is not included.
- \`THIRD_PARTY_NOTICES.txt\`: the licences of what the bundle includes.

${rules.provenance}`,
);

// onnxruntime-web's own compiled WebAssembly and the loader it imports at run
// time, the two files the extension ships beside its model worker.
const runtimeFiles = ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"];
const privateAi = await bundle({
  folder: "private-ai",
  file: "private-ai.min.js",
  entry: privateAiEntry(commit, DEFAULT_MODEL_HOST),
  banner: "Insusty Privacy Coach rule-based detector and on-device model runtime",
  define: { __INSUSTY_MODEL_HOST__: JSON.stringify(DEFAULT_MODEL_HOST) },
  // The box runs the model on the processor only, so it ships onnxruntime-web's processor build,
  // about half the size of the one that also carries the graphics card's code.
  alias: { "onnxruntime-web": "onnxruntime-web/wasm" },
});
const runtimeLines = [];
for (const file of runtimeFiles) {
  const to = path.join(privateAi.outputFolder, file);
  await copyFile(path.join(checkout, "node_modules/onnxruntime-web/dist", file), to);
  const bytes = await readFile(to);
  runtimeLines.push(`  - \`${file}\`: ${bytes.length} bytes; SHA-256 \`${sha256Of(bytes)}\`.`);
}
await writeFile(
  path.join(privateAi.outputFolder, "README.md"),
  `# Private AI bundle

Built output, not source: do not edit these files by hand. The page loads
these files only after a visitor chooses to download the model.

- \`private-ai.min.js\`: the rule-based detection and redaction of Insusty
  Privacy Coach with its on-device model runtime (GLiNER2 on onnxruntime-web),
  as one minified ES module for \`../private-ai-worker.js\`. It exports the
  detector's interface (\`categories\`, \`addressCountries\`,
  \`defaultSettings()\`, \`configure(settings)\`, \`redact(text)\`) with Private
  AI on, and \`model\`, \`labels\`, \`modelHost\` and \`loadModel({ fetch, cache })\`.
  The model weights are not here: \`loadModel\` downloads them from
  \`modelHost\` (${DEFAULT_MODEL_HOST}),
  the extension's pinned Hugging Face folder, and checks each file against the
  hash the extension pins. The model is GLiNER2 PII, low memory, licensed Apache-2.0.
- onnxruntime-web's compiled WebAssembly and its loader, as published (MIT,
  listed in the notices):
${runtimeLines.join("\n")}
- \`THIRD_PARTY_NOTICES.txt\`: the licences of what the bundle includes.

${privateAi.provenance}`,
);
