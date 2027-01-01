/**
 * Builds the one bundle of third-party code the post "Fool the scorer" needs: the Markdown parser
 * (markdown-it) and the HTML parser (htmlparser2), at the versions package-lock.json pins.
 *
 *   node tools/build-scorer-parsers.mjs
 *
 * Browsers cannot import packages by name, so they are bundled into site/assets/js/scorer-bench/parsers/,
 * with the licence of everything bundled and a provenance note. tests/scorer-bench-parsers.test.mjs
 * rebuilds it and compares, so the committed file cannot drift from the pinned packages.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const outputFolder = path.join(repoRoot, "site/assets/js/scorer-bench/parsers");

// The four inline rules are the ones the workbench wraps, to note which piece of text made a link.
const ENTRY = `
export { default as MarkdownIt } from "markdown-it";
export { default as autolinkRule } from "markdown-it/lib/rules_inline/autolink.mjs";
export { default as htmlInlineRule } from "markdown-it/lib/rules_inline/html_inline.mjs";
export { default as imageRule } from "markdown-it/lib/rules_inline/image.mjs";
export { default as linkRule } from "markdown-it/lib/rules_inline/link.mjs";
export { Parser as HtmlParser } from "htmlparser2";
`;

const packageFile = (folder, name) => path.join(repoRoot, folder, name);

/** The folder, under node_modules/, of the package a bundled file belongs to. */
const packageFolder = (input) => input.match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0];

/** The licence notice of every package that has code in the bundle. */
function licences(folders) {
  return folders
    .map((folder) => {
      const { name, version, license } = JSON.parse(
        readFileSync(packageFile(folder, "package.json"), "utf8"),
      );
      const file = ["LICENSE", "LICENSE.md", "LICENSE.txt", "LICENSE-MIT.txt"].find((candidate) =>
        existsSync(packageFile(folder, candidate)),
      );
      if (!file) throw new Error(`no licence file in ${folder}`);
      const text = readFileSync(packageFile(folder, file), "utf8").trim();
      return { name, version, license, text };
    })
    .sort((one, other) => one.name.localeCompare(other.name));
}

/** @returns the bundle's code and the packages in it, without writing anything. */
export async function buildParsers() {
  const result = await esbuild.build({
    stdin: { contents: ENTRY, resolveDir: repoRoot, sourcefile: "entry.mjs" },
    absWorkingDir: repoRoot,
    bundle: true,
    format: "esm",
    minify: true,
    legalComments: "none",
    metafile: true,
    write: false,
    outfile: "parsers.min.js",
  });
  const output = Object.values(result.metafile.outputs)[0];
  const folders = Object.entries(output.inputs)
    .filter(([, { bytesInOutput }]) => bytesInOutput > 0)
    .map(([input]) => packageFolder(input))
    .filter(Boolean);
  return { code: result.outputFiles[0].text, packages: licences([...new Set(folders)]) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { code, packages } = await buildParsers();
  writeFileSync(path.join(outputFolder, "parsers.min.js"), code);
  writeFileSync(
    path.join(outputFolder, "LICENSES.txt"),
    packages.map((p) => `${p.name} ${p.version} (${p.license})\n\n${p.text}\n`).join("\n---\n\n"),
  );
  writeFileSync(
    path.join(outputFolder, "README.md"),
    `# parsers

Built output, not source: do not edit. Rebuild with \`node tools/build-scorer-parsers.mjs\`.

\`parsers.min.js\` bundles the Markdown and HTML parsers the guards of
[Fool the scorer](../../../../blog/fool-the-scorer/index.html) read text with. Their licences are
in [LICENSES.txt](LICENSES.txt).

| Package | Version | Licence |
| ------- | ------- | ------- |
${packages.map((p) => `| ${p.name} | ${p.version} | ${p.license} |`).join("\n")}

Size: ${Buffer.byteLength(code)} bytes; SHA-256 \`${createHash("sha256").update(code).digest("hex")}\`.
`,
  );
  console.log(`parsers.min.js: ${Buffer.byteLength(code)} bytes`);
}
