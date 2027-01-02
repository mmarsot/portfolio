/**
 * Where the workbench's code is. The workbench is public: the pages that show its results link its
 * repository, and the notes on the copied data say which commit ids a visitor cannot look up.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { earlierHistoryNote } from "../tools/earlier-history.mjs";
import { readPage, siteRoot } from "./site-files.mjs";

const repository = "https://github.com/mmarsot/ai-eval-workbench";
const inRepo = (file) => readFileSync(path.join(siteRoot, "..", file), "utf8");

/** The provenance notes beside the copied data. */
const notes = [
  "site/assets/data/attack-lab/README.md",
  "site/assets/data/company-flow/README.md",
  "site/assets/data/scorer-bench/README.md",
  "tests/data/scorer-bench/README.md",
];

describe("the workbench's code", () => {
  test("the pages built on the workbench link its repository", () => {
    // A reader of the runs or the scorer can go and read the code that made them.
    for (const page of [
      "blog/attack-an-ai-assistant/index.html",
      "blog/fool-the-scorer/index.html",
      "projects/insusty-privacy-coach/company-flow/index.html",
    ]) {
      const main = readPage(page).querySelector("main");
      assert.ok(main.querySelector(`a[href="${repository}"]`), page);
      assert.doesNotMatch(main.text, /private (evaluation )?workbench/i, page);
    }
  });

  test("each note on copied data says its old commit ids are not in the public repository", () => {
    // Someone who searches the repository for the id is told why it is not there, and gets no dead link.
    for (const note of notes) {
      const text = inRepo(note);
      assert.match(text.replace(/\s+/g, " "), /earlier private history.*not in the public repository/, note);
      assert.doesNotMatch(text, /\/(commit|tree|blob)\/[0-9a-f]{7}/, `${note}: no link to a commit`);
    }
  });

  test("an import of a newer export writes no note about earlier history", () => {
    // A commit of the public repository can be looked up, so the note would be false.
    assert.equal(earlierHistoryNote("dc5bb454137d4ff1e5611354bfd3ec458692a4ff"), "");
    assert.match(earlierHistoryNote("c7d455de"), /earlier private history/);
  });
});
