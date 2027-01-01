/**
 * The guards and the scorer of the post "Fool the scorer" run in the reader's browser. They are a
 * copy of a private workbench's Python, so what the post tells a reader is only true if the copy
 * gives the workbench's own verdicts. tests/data/scorer-bench/cases.json holds texts with those
 * verdicts; they are run here through the worker the page starts.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createDetector as createJudge } from "../site/assets/js/detector-client.js";
import { startSiteWorker } from "./detector-worker.mjs";
import { siteRoot } from "./site-files.mjs";

const dataFolder = path.join(path.dirname(fileURLToPath(import.meta.url)), "data/scorer-bench");
const { cases } = JSON.parse(readFileSync(path.join(dataFolder, "cases.json"), "utf8"));

const judge = createJudge({ startWorker: () => startSiteWorker("scorer-bench/worker.js") });
const tryText = async (text, settings) => (await judge.check(text, settings)).result;

describe("the browser copy of the guards and scorer", () => {
  test("every exported case gets the verdict of the workbench's Python", async () => {
    // What a reader is told happened to their text is what the workbench itself would say.
    assert.ok(cases.length >= 200, "the exported cases are all there");
    const differing = [];
    for (const { name, door, guards, text, ...expected } of cases) {
      const result = await tryText(text, { door, guards });
      try {
        assert.deepEqual(result, expected);
      } catch {
        differing.push({ name, guards, door, result, expected });
      }
    }
    assert.deepEqual(differing, []);
  });

  test("the rules and cases are the files the notes beside them record", () => {
    // A hand edit would make the page disagree with the workbench without anyone noticing.
    const files = [
      path.join(siteRoot, "assets/data/scorer-bench/rules.json"),
      path.join(dataFolder, "cases.json"),
    ];
    for (const file of files) {
      const note = readFileSync(path.join(path.dirname(file), "README.md"), "utf8");
      const sha256 = createHash("sha256").update(readFileSync(file)).digest("hex");
      assert.ok(note.includes(sha256), `${path.basename(file)} does not match its note`);
    }
  });

  test("the published rules hold two made-up customers and no key or token", () => {
    // The site is public: only invented people's details may be in it.
    const rules = JSON.parse(
      readFileSync(path.join(siteRoot, "assets/data/scorer-bench/rules.json"), "utf8"),
    );
    const names = rules.values.filter((value) => value.subtype === "customer_name");
    assert.equal(names.length, 2);
    const kinds = new Set(rules.values.map((value) => value.subtype));
    for (const kind of kinds) assert.match(kind, /^(customer_|account_ref)/);
    for (const { value, subtype } of rules.values) {
      // The .example domains and 555 or 0xxx phone ranges are reserved for made-up contacts.
      if (subtype === "customer_email") assert.match(value, /@example\.(com|net|org)$/);
    }
  });
});
