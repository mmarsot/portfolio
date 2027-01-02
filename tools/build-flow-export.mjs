#!/usr/bin/env node
/**
 * Refreshes the recorded company runs that the workflow player replays, from
 * a checkout of the evaluation workbench:
 *
 *   node tools/build-flow-export.mjs <checkout> <commit>
 *
 * Needs git and uv. The named commit is copied out of the checkout with
 * `git archive` into a temporary folder, so the checkout stays read-only and
 * its working tree does not matter; the workbench's own `wb export` command
 * then writes the export there. The replays use a scripted mock model: no
 * network and no AI call. Only the export, bundle.json, and a provenance
 * note are written to the site (site/assets/data/company-flow/); no source,
 * test or schema of the workbench leaves the temporary folder.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { earlierHistoryNote } from "./earlier-history.mjs";

const [checkoutArgument, commitArgument] = process.argv.slice(2);
if (!checkoutArgument || !/^[0-9a-f]{7,40}$/.test(commitArgument ?? "")) {
  console.error("usage: node tools/build-flow-export.mjs <workbench checkout> <commit sha>");
  process.exit(2);
}
const checkout = path.resolve(checkoutArgument);
const outputFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../site/assets/data/company-flow",
);
const run = (command, args, options = {}) =>
  execFileSync(command, args, { encoding: "utf8", ...options }).trim();

// The full id, so the export records exactly which commit it came from.
const commit = run("git", ["-C", checkout, "rev-parse", "--verify", `${commitArgument}^{commit}`]);
const scratch = await mkdtemp(path.join(tmpdir(), "flow-export-"));
try {
  const source = path.join(scratch, "source");
  const exported = path.join(scratch, "export");
  await mkdir(source);
  const archive = execFileSync("git", ["-C", checkout, "archive", commit], { maxBuffer: 1 << 28 });
  execFileSync("tar", ["-x", "-C", source], { input: archive });
  // A virtual environment of the calling shell would make uv use the wrong project.
  const env = { ...process.env };
  delete env.VIRTUAL_ENV;
  run("uv", ["run", "--quiet", "wb", "export", "--out", exported, "--commit", commit], {
    cwd: source,
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  const bundle = await readFile(path.join(exported, "bundle.json"));
  const { manifest, runs } = JSON.parse(bundle.toString("utf8"));
  if (manifest.format_version !== 1)
    throw new Error(`export format ${manifest.format_version}: update the player`);

  await mkdir(outputFolder, { recursive: true });
  await writeFile(path.join(outputFolder, "bundle.json"), bundle);
  const sha256 = createHash("sha256").update(bundle).digest("hex");
  const scenarios = manifest.scenarios.map(({ name, runs: names }) => `\`${name}\` (${names.length} paths)`);
  const readme = `# Recorded company runs

Generated data, not source: do not edit \`bundle.json\` by hand.

\`bundle.json\` is the static export of the
[evaluation workbench](https://github.com/mmarsot/ai-eval-workbench):
a synthetic company, and a recorded run of every path of every
shipped scenario, with what the privacy checkpoint hid or held and what
leaked already worked out. The workflow player
(\`../../js/company-flow/player.js\`) replays it. Every name and value in it
is made up.

## Provenance

- Source: the evaluation workbench, commit \`${commit}\`
  (export format ${manifest.format_version}).
- Built with: \`node tools/build-flow-export.mjs <checkout> ${commit}\`,
  which runs the workbench's \`wb export\` on a scripted mock model.
- Scenarios: ${scenarios.join(", ")}; ${runs.length} runs in all.
- Size: ${bundle.length} bytes; SHA-256 \`${sha256}\`.
${earlierHistoryNote(commit)}`;
  await writeFile(path.join(outputFolder, "README.md"), readme);
  console.log(`bundle.json: ${bundle.length} bytes, ${runs.length} runs, sha256 ${sha256}`);
} finally {
  await rm(scratch, { recursive: true, force: true });
}
