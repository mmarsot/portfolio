/**
 * The Markdown and HTML parsers of "Fool the scorer" are third-party code, committed as one bundle.
 * What a reader's browser runs has to be the pinned packages, with their licences beside them.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { buildParsers, outputFolder } from "../tools/build-scorer-parsers.mjs";

const published = (file) => readFileSync(path.join(outputFolder, file), "utf8");

describe("the bundled parsers", () => {
  test("are exactly what the pinned packages build to, each with its licence published", async () => {
    // A stale or hand-edited bundle would run code nobody can trace to a released package.
    const { code, packages } = await buildParsers();
    assert.equal(published("parsers.min.js"), code);
    const notices = published("LICENSES.txt");
    for (const { name, version, text } of packages) {
      assert.ok(notices.includes(`${name} ${version}`) && notices.includes(text), name);
    }
  });
});
