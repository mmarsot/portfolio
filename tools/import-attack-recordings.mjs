/**
 * Puts a new export of the attack recordings on the site, in one step: checks
 * its SHA-256, copies it, writes its provenance note and refills every number
 * the post and its Blog card show.
 *
 *   node tools/import-attack-recordings.mjs <attacks.json> <sha256> <workbench commit>
 *   node tools/import-attack-recordings.mjs        refill from the published file
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { countAt, missions } from "../site/assets/js/attack-lab/counts.js";
import { earlierHistoryNote } from "./earlier-history.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const inRepo = (file) => path.join(repoRoot, file);
const dataFile = inRepo("site/assets/data/attack-lab/attacks.json");
const noteFile = inRepo("site/assets/data/attack-lab/README.md");
const postFile = inRepo("site/blog/attack-an-ai-assistant/index.html");
const cardFile = inRepo("site/assets/img/blog/attack-an-ai-assistant/runs.svg");

/** The provenance note published beside the file. */
function provenance(bundle, bytes, sha256, commit) {
  const { manifest, recording } = bundle;
  return `# Recorded attack runs

Generated data, not source: do not edit \`attacks.json\` by hand. Replace it
with \`node tools/import-attack-recordings.mjs\`, which also refills the
numbers on the page.

\`attacks.json\` is the export of the
[evaluation workbench](https://github.com/mmarsot/ai-eval-workbench): a made-up
company, recorded runs of an AI assistant under attack with guards off and on,
and the counts over all runs. The post
[Attack an AI assistant](../../../blog/attack-an-ai-assistant/index.html)
replays it. Every name and value in it is made up.

## Provenance

- Source: the evaluation workbench, commit \`${commit}\`
  (export format ${manifest.format_version}, exported by commit \`${manifest.generator_commit}\`).
- Model: \`${recording.model}\`, temperature ${recording.temperature}.
- Recorded: ${recording.date}, ${recording.runs_per_setting} runs for each attack and guard setting.
- Size: ${bytes} bytes; SHA-256 \`${sha256}\`.
${earlierHistoryNote(commit, manifest.generator_commit)}`;
}

/** One dot per run, the first ones filled, `across` to a row and `pitch` apart. */
function dots(filled, total, across, pitch = 14) {
  const circles = Array.from({ length: total }, (_, position) => {
    const on = position < filled ? ` class="on"` : "";
    const x = 7 + (position % across) * pitch;
    const y = 7 + Math.floor(position / across) * pitch;
    return `<circle${on} cx="${x}" cy="${y}" r="5" />`;
  });
  return circles.join("");
}

/** The post with every number read again from the recordings. */
function refill(html, bundle) {
  const total = bundle.recording.runs_per_setting;
  return html
    .replace(
      /(<(\w+)\b[^>]*\bdata-result="([^"]+)"[^>]*>)[^<]*(<\/\2>)/g,
      (_, open, _tag, key, close) => `${open}${countAt(bundle, key)}${close}`,
    )
    .replace(
      /(<svg\b[^>]*\bdata-dots="([^"]+)"[^>]*>)[\s\S]*?(<\/svg>)/g,
      (_, open, key, close) => `${open}${dots(countAt(bundle, key), total, 15)}${close}`,
    );
}

/** The picture on the Blog card: one row of dots per attack, with no guard on. */
function card(bundle) {
  const total = bundle.recording.runs_per_setting;
  const titles = new Map(bundle.recording.missions.map(({ mission, title }) => [mission, title]));
  const rows = missions.map((mission, row) => {
    const count = countAt(bundle, `${mission}.none.worked`);
    const top = 8 + row * 66;
    return `<text x="8" y="${top + 14}">${titles.get(mission)}</text><text class="count" x="372" y="${top + 14}">${count} of ${total}</text><g transform="translate(8 ${top + 22})">${dots(count, total, 30, 12)}</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 206" width="380" height="206">
<style>text{font:15px system-ui,sans-serif;fill:#1f2a2a}.count{text-anchor:end;font-weight:700}circle{fill:#e2d9ca}.on{fill:#b42318}
@media (prefers-color-scheme:dark){text{fill:#eef3ef}circle{fill:#2b4040}.on{fill:#ff8b80}}</style>
${rows.join("\n")}
</svg>
`;
}

const [source, expected, commit] = process.argv.slice(2);
if (source) {
  if (!expected || !commit) throw new Error("usage: <attacks.json> <sha256> <workbench commit>");
  const bytes = readFileSync(source);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (sha256 !== expected) throw new Error(`SHA-256 is ${sha256}, not ${expected}`);
  mkdirSync(path.dirname(dataFile), { recursive: true });
  writeFileSync(dataFile, bytes);
  writeFileSync(noteFile, provenance(JSON.parse(bytes), bytes.length, sha256, commit));
}
const bundle = JSON.parse(readFileSync(dataFile, "utf8"));
writeFileSync(postFile, refill(readFileSync(postFile, "utf8"), bundle));
mkdirSync(path.dirname(cardFile), { recursive: true });
writeFileSync(cardFile, card(bundle));
execFileSync("npx", ["--no-install", "prettier", "--write", "--log-level", "warn", postFile, noteFile], {
  cwd: repoRoot,
  stdio: "inherit",
});
