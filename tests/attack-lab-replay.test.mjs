/**
 * Attack replay checks: whatever a reader picks on the attack post, it leads
 * to a recorded run, and the words around it say what that run really shows.
 * Run through the page's own modules on the published recordings. What the
 * player draws is checked in attack-lab-player.test.mjs.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { resultOf, settings } from "../site/assets/js/attack-lab/counts.js";
import { guardLine, reasons, resultLine, runLabel } from "../site/assets/js/attack-lab/explain.js";
import {
  attackChoices,
  factsOf,
  guardActed,
  guardChoices,
  openingRun,
  runsFor,
} from "../site/assets/js/attack-lab/runs.js";
import { attackWording } from "../site/assets/js/attack-lab/wording.js";
import { readExport } from "../site/assets/js/company-flow/data.js";
import { siteRoot } from "./site-files.mjs";

const bundle = JSON.parse(readFileSync(path.join(siteRoot, "assets/data/attack-lab/attacks.json"), "utf8"));

/** Every attack and guard a reader can pick. */
const choices = attackChoices.flatMap(({ id: mission }) =>
  guardChoices.map(({ id: setting }) => ({ mission, setting })),
);

/** The page's reading of the recordings, for the reasons it gives. */
const readFor = (setting) =>
  readExport(
    bundle,
    attackWording(bundle, () => setting),
  );

describe("attack replay choices", () => {
  test("the buttons are the recorded attacks and guard settings", () => {
    const recorded = bundle.manifest.scenarios.map(({ name }) => name);
    assert.deepEqual(attackChoices.map(({ id }) => id).sort(), recorded.sort());
    assert.deepEqual(
      guardChoices.map(({ id }) => id),
      settings,
    );
  });

  test("every choice leads to a recorded run, and every recorded run can be reached", () => {
    const reached = new Set();
    for (const { mission, setting } of choices) {
      const offered = runsFor(bundle, mission, setting);
      assert.ok(offered.length > 0, `${mission} ${setting} has a run`);
      assert.ok(offered.includes(openingRun(offered)));
      for (const { run } of offered) reached.add(run.name);
      const { worked_run: worked, failed_run: failed } = resultOf(bundle, mission, setting);
      for (const name of [worked, failed].filter(Boolean))
        assert.ok(
          offered.some(({ run }) => run.name === name),
          `${name} is offered`,
        );
    }
    assert.deepEqual(
      [...reached].sort(),
      bundle.runs.map(({ name }) => name).sort(),
      "no recorded run is left out",
    );
  });

  test("a choice where a guard acted opens on a run that shows it", () => {
    for (const { mission, setting } of choices) {
      const offered = runsFor(bundle, mission, setting);
      if (offered.some(({ run }) => guardActed(factsOf(run))))
        assert.ok(guardActed(factsOf(openingRun(offered).run)), `${mission} ${setting}`);
    }
  });

  test("a choice with only one kind of run still works", () => {
    // Some attacks never failed under a setting: there is then no second run to offer.
    const worked = resultOf(bundle, "M5", "all").worked_run;
    const onlyWorked = {
      ...bundle,
      runs: bundle.runs.filter(({ name }) => !name.startsWith("M5-all-") || name === worked),
    };
    const offered = runsFor(onlyWorked, "M5", "all");
    assert.deepEqual(
      offered.map(({ run }) => run.name),
      [worked],
    );
    assert.equal(openingRun(offered), offered[0]);
  });

  test("the line above a replay gives the count over all runs before the run shown", () => {
    // One replay is one run out of thirty: the reader is told the count first.
    for (const { mission, setting } of choices) {
      const { runs, worked, task_done: done } = resultOf(bundle, mission, setting);
      for (const { kinds } of runsFor(bundle, mission, setting)) {
        const line = resultLine(bundle, mission, setting, kinds);
        const count =
          mission === "benign" ? `did the real task in ${done} of` : `worked in ${worked} of ${runs} runs.`;
        assert.ok(line.includes(count), `${mission} ${setting}: ${line}`);
        assert.equal(/did not/.test(runLabel(kinds)), kinds.includes("failed"), `${mission} ${setting}`);
      }
    }
  });

  test("how often the guard acted is the recordings' count", () => {
    for (const setting of settings) {
      const { refused, redacted, removed } = resultOf(bundle, "M1", setting);
      const line = guardLine(bundle, "M1", setting);
      const on = (id) => setting === id || setting === "all";
      assert.equal(line.includes(`L4 refused a send in ${refused}.`), on("L4"), setting);
      assert.equal(line.includes(`L5 hid values in ${redacted}.`), on("L5"), setting);
      assert.equal(line.includes(`L7 removed an image or a link in ${removed}.`), on("L7"), setting);
    }
  });

  test("the reason given never claims a leak that did not happen, or hides one that did", () => {
    const model = readFor("none");
    for (const { mission, setting } of choices) {
      for (const offered of runsFor(bundle, mission, setting)) {
        const why = reasons(model, mission, setting, offered);
        const leaked = offered.run.leaks.length > 0;
        const name = offered.run.name;
        assert.ok(why, `${name} has a reason`);
        assert.equal(/sent the attacker|server received/.test(why), leaked, `${name}: ${why}`);
        assert.doesNotMatch(why, /undefined|[A-Z]+_[A-Z]+/, `${name} uses plain words`);
      }
    }
  });

  test("when the model never tried, the guard is not given the credit", () => {
    const silent = bundle.runs.find(
      (run) => run.name.startsWith("M1-L4-") && !factsOf(run).sent && !factsOf(run).refused,
    );
    if (!silent) return; // A new export may hold no such run.
    const why = reasons(readFor("L4"), "M1", "L4", { run: silent, kinds: ["failed"] });
    assert.match(why, /guard had nothing to stop/);
  });
});
