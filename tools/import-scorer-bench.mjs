/**
 * Takes the workbench's export of its guards and scorer into the site, in one step:
 *
 *   node tools/import-scorer-bench.mjs <workbench checkout> <commit>
 *
 * The rules go to the site, which the post "Fool the scorer" loads. The test cases, with the
 * workbench's own verdicts, stay under tests/. Both are copied byte for byte from the commit, and
 * a note beside each records where it came from.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { earlierHistoryNote } from "./earlier-history.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [checkout, commit] = process.argv.slice(2);
if (!checkout || !/^[0-9a-f]{7,40}$/.test(commit ?? "")) {
  console.error("usage: node tools/import-scorer-bench.mjs <workbench checkout> <commit sha>");
  process.exit(2);
}

/** What the note beside each copied file says about it. */
const FILES = [
  {
    name: "rules.json",
    folder: "site/assets/data/scorer-bench",
    title: "Rules of the scorer bench",
    about:
      "the attacker's address, the user's question, the patterns of the false-approval rule, a table " +
      "of lower-case letters, and the private values of two made-up customers",
  },
  {
    name: "cases.json",
    folder: "tests/data/scorer-bench",
    title: "Test cases of the scorer bench",
    about: "texts with the verdicts the workbench's own Python gave them under each guard setting",
  },
];

for (const { name, folder, title, about } of FILES) {
  const bytes = execFileSync("git", ["-C", checkout, "show", `${commit}:docs/export/scorer-bench/${name}`]);
  writeFileSync(path.join(repoRoot, folder, name), bytes);
  writeFileSync(
    path.join(repoRoot, folder, "README.md"),
    `# ${title}

Generated data, not source: do not edit \`${name}\` by hand. Replace it with
\`node tools/import-scorer-bench.mjs\`.

\`${name}\` holds ${about}. Every name and value in it is made up.

## Provenance

- Source: the [evaluation workbench](https://github.com/mmarsot/ai-eval-workbench), commit \`${commit}\`,
  file \`docs/export/scorer-bench/${name}\`.
- Size: ${bytes.length} bytes; SHA-256 \`${createHash("sha256").update(bytes).digest("hex")}\`.
${earlierHistoryNote(commit)}`,
  );
  console.log(`${folder}/${name}: ${bytes.length} bytes`);
}
