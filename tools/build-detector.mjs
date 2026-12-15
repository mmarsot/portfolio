#!/usr/bin/env node
/**
 * Rebuilds the try-it box's detector from a checkout of the private
 * InsustyPromptCoach repository:
 *
 *   node tools/build-detector.mjs <checkout> <commit>
 *
 * The checkout needs its node_modules installed. Only the built output is
 * written to the site (site/assets/js/detector/): one minified ESM bundle of
 * the rule-based detection and redaction, the licence notices of what it
 * bundles, and a provenance note. No source, source map or test leaves the
 * checkout, so CI never needs the private repository.
 */
import { createHash } from "node:crypto";
import { readFile, rm, mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const [checkoutArgument, commit] = process.argv.slice(2);
if (!checkoutArgument || !/^[0-9a-f]{7,40}$/.test(commit ?? "")) {
  console.error("usage: node tools/build-detector.mjs <InsustyPromptCoach checkout> <commit sha>");
  process.exit(2);
}
const checkout = path.resolve(checkoutArgument);
const outputFolder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site/assets/js/detector");

// The entry the demo needs: the extension's redaction module with the rules
// engine only, so no model, worker or weights are bundled. It exports the
// settings the rules read (categories, numbered placeholders, address
// countries, custom API-key patterns) with the extension's defaults, and
// configure() to apply them; Private AI stays off. Kept here, not in the
// checkout, so the checkout stays read-only.
const entry = `
import { CATEGORIES, DEFAULT_CONFIG, SUPPORTED_ADDRESS_COUNTRIES } from "./src/config/config";
import { toRedactionConfig } from "./src/redaction/config";
import { createRedactionModule } from "./src/redaction/module";
import { replacementOf } from "./src/redaction/numbering";
import { rulesEngine } from "./src/detection/rules-engine";

const module = createRedactionModule({
  info: { name: "insusty-prompt-coach", version: ${JSON.stringify(commit)} },
  rules: rulesEngine,
});

export const categories = [...CATEGORIES];
export const addressCountries = [...SUPPORTED_ADDRESS_COUNTRIES];

export function defaultSettings() {
  return {
    categories: { ...DEFAULT_CONFIG.categories },
    pseudonymization: DEFAULT_CONFIG.pseudonymization,
    addressCountries: [...DEFAULT_CONFIG.addressCountries],
    apiProviders: { custom: DEFAULT_CONFIG.apiProviders.custom.map(({ name, pattern }) => ({ name, pattern })) },
  };
}

// A setting left out keeps the extension's default; unknown countries are dropped.
export function configure(settings = {}) {
  const defaults = defaultSettings();
  const custom = settings.apiProviders?.custom ?? defaults.apiProviders.custom;
  module.configure(
    toRedactionConfig({
      ...DEFAULT_CONFIG,
      categories: { ...defaults.categories, ...settings.categories },
      pseudonymization: settings.pseudonymization ?? defaults.pseudonymization,
      addressCountries: (settings.addressCountries ?? defaults.addressCountries).filter((country) =>
        addressCountries.includes(country),
      ),
      apiProviders: { custom: custom.map(({ name, pattern }) => ({ name: String(name).trim(), pattern: String(pattern) })) },
    }),
  );
}

// Each check is its own conversation, so numbered placeholders start at 1.
let checks = 0;
export async function redact(text) {
  const result = await module.redactText(text, { conversation: "check-" + ++checks });
  return {
    redacted: result.redacted ?? text,
    findings: result.spans.map((span) => ({
      start: span.start,
      end: span.end,
      label: span.label,
      redacted: span.redacted,
      replacement: replacementOf(span),
    })),
  };
}
`;

// The checkout's own esbuild, at the version its lockfile pins, so the
// portfolio needs no bundler of its own.
const require = createRequire(path.join(checkout, "package.json"));
const esbuild = require("esbuild");
const licences = await import(pathToFileURL(path.join(checkout, "scripts/bundle-licenses.mjs")).href);

await rm(outputFolder, { recursive: true, force: true });
await mkdir(outputFolder, { recursive: true });
const bundleFile = path.join(outputFolder, "detector.min.js");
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
  banner: {
    js: "/*! Insusty Privacy Coach rule-based detector, built output. Licences: THIRD_PARTY_NOTICES.txt */",
  },
  charset: "utf8",
  metafile: true,
  logLevel: "warning",
});

// Minifying drops licence comments, so every bundled package's licence and
// notice files go in one notices file, as the extension's build does.
const packages = licences.bundledPackages([result.metafile]).map((folder) => path.join(checkout, folder));
const { copies, missing } = await licences.licenseCopies(packages, {
  vendored: path.join(checkout, "third-party-licenses"),
});
if (missing.length) throw new Error(`no licence file for: ${missing.join(", ")}`);
const extensionNotices = await readFile(path.join(checkout, "THIRD_PARTY_NOTICES.md"), "utf8");
const betterleaks = /## Betterleaks secret rules[\s\S]*?```\n([\s\S]*?)```/.exec(extensionNotices);
if (!betterleaks) throw new Error("Betterleaks licence not found in THIRD_PARTY_NOTICES.md");
const sections = [
  "Third-party notices for detector.min.js\n\nThe bundle includes the following work. Each section names a package\n(or rule set) and gives its licence and notice files verbatim.",
  `== Betterleaks secret rules (https://github.com/betterleaks/betterleaks)\nThe secret rules are translated from Betterleaks' rule set.\n\n${betterleaks[1].trim()}`,
];
for (const { from, to } of copies) {
  sections.push(`== ${to}\n\n${(await readFile(from, "utf8")).trim()}`);
}
await writeFile(path.join(outputFolder, "THIRD_PARTY_NOTICES.txt"), `${sections.join("\n\n")}\n`);

const bundle = await readFile(bundleFile);
const sha256 = createHash("sha256").update(bundle).digest("hex");
const packageList = [...new Set(copies.map(({ to }) => to.split("/").slice(0, -1).join("/")))];
const readme = `# Detector bundle

Built output, not source: do not edit these files by hand.

- \`detector.min.js\`: the rule-based detection and redaction of Insusty
  Privacy Coach, as one minified ES module for the try-it box
  (\`../detector-worker.js\`). It exports \`categories\`, \`addressCountries\`,
  \`defaultSettings()\` (the extension's defaults), \`configure(settings)\` and
  \`redact(text)\`. Private AI (the on-device model) is not included.
- \`THIRD_PARTY_NOTICES.txt\`: the licences of what the bundle includes.

## Provenance

- Source: the private repository \`InsustyPromptCoach\`, commit \`${commit}\`.
- Built with: \`node tools/build-detector.mjs <checkout> ${commit}\` (esbuild
  ${esbuild.version}, minified, no source map).
- Size: ${bundle.length} bytes; SHA-256 \`${sha256}\`.
- Bundled packages: ${packageList.map((name) => `\`${name}\``).join(", ")}.
`;
await writeFile(path.join(outputFolder, "README.md"), readme);
console.log(`detector.min.js: ${bundle.length} bytes, sha256 ${sha256}`);
