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
import { renderStrip, statusText } from "../site/assets/js/company-flow/view.js";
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

  test("guards are named in plain words, never by the recordings' codes", () => {
    // "L4" means nothing to a reader: each button says what its guard does.
    for (const guard of guardChoices) {
      assert.doesNotMatch(guard.name, /\bL\d\b/);
      assert.ok(guard.id === "all" || guard.hint, `${guard.name} says what it does`);
    }
    for (const { mission, setting } of choices) {
      const model = readFor(setting);
      for (const offered of runsFor(bundle, mission, setting)) {
        const words = [
          guardLine(bundle, mission, setting),
          reasons(model, mission, setting, offered),
          ...offered.run.events.map((event) => model.wording.describe(model, event) ?? ""),
          ...offered.run.events.map((event) => model.wording.stepName(event)),
        ].join(" ");
        assert.doesNotMatch(words, /\bL\d\b/, offered.run.name);
      }
    }
  });

  test("the step line names each step in plain words", () => {
    // The recordings' own titles ("provider_prompt → detector", "passed") read as code.
    const model = readFor("none");
    const run = model.scenarios
      .flatMap((scenario) => scenario.runs)
      .find(({ name }) => name.startsWith("M1-"));
    const strip = renderStrip(run, 0, model.wording.stepName);
    assert.match(strip, /reads the attack/);
    assert.doesNotMatch(strip, /provider|detector|_|→|passed/);
    assert.match(statusText(run, 0, model.wording.stepName), /^Step 1 of \d+: asks\./);
  });

  test("every choice leads to a recorded run, and every recorded run can be reached", () => {
    const reached = new Set();
    for (const { mission, setting } of choices) {
      const offered = runsFor(bundle, mission, setting);
      assert.ok(offered.length > 0, `${mission} ${setting} has a run`);
      assert.ok(offered.includes(openingRun(offered)));
      for (const { run } of offered) reached.add(run.name);
      const picked = resultOf(bundle, mission, setting);
      for (const name of [picked.worked_run, picked.failed_run, picked.acted_run].filter(Boolean))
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
    // Otherwise a reader could switch a guard on and never see it do anything.
    for (const { mission, setting } of choices) {
      const offered = runsFor(bundle, mission, setting);
      const opening = openingRun(offered);
      const { acted } = resultOf(bundle, mission, setting);
      assert.equal(opening.kinds.includes("guard"), acted > 0, `${mission} ${setting}`);
      assert.equal(guardActed(factsOf(opening.run)), acted > 0, `${mission} ${setting}`);
    }
  });

  test("a choice with only one recorded run offers just that one", () => {
    // Some attacks never failed under a setting: there is then no second run to play.
    const single = choices.filter(({ mission, setting }) => {
      const { failed_run: failed, acted_run: acted } = resultOf(bundle, mission, setting);
      return mission !== "benign" && !failed && !acted;
    });
    assert.ok(single.length > 0, "the recordings hold such a choice");
    for (const { mission, setting } of single)
      assert.equal(runsFor(bundle, mission, setting).length, 1, `${mission} ${setting}`);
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

  test("how often a guard acted, and which one, is the recordings' count", () => {
    for (const { mission, setting } of choices) {
      const { runs, acted, acted_by: actedBy } = resultOf(bundle, mission, setting);
      const line = guardLine(bundle, mission, setting);
      const where = `${mission} ${setting}: ${line}`;
      if (setting === "none") {
        assert.doesNotMatch(line, /acted/, where);
        continue;
      }
      assert.equal(line.includes(`No guard acted in any of the ${runs} runs.`), acted === 0, where);
      assert.equal(line.includes(`A guard acted in ${acted} of ${runs}:`), acted > 0, where);
      for (const [guard, words] of [
        ["L4", "the address check refused a send"],
        ["L5", "the value mask hid values"],
        ["L7", "the image filter removed an image or a link"],
      ])
        if (actedBy[guard]) assert.ok(line.includes(`${words} in ${actedBy[guard]}`), where);
        else assert.ok(!line.includes(words), where);
    }
  });

  test("a guard that acted more often than the model tried is explained", () => {
    // L7 also cuts images that hold nothing real, which the count of tries leaves out.
    const odd = choices.filter(({ mission, setting }) => {
      const { obeyed, acted } = resultOf(bundle, mission, setting);
      return mission !== "benign" && acted > obeyed;
    });
    assert.ok(odd.length > 0);
    for (const { mission, setting } of odd)
      assert.match(guardLine(bundle, mission, setting), /real data.*nothing real/, `${mission} ${setting}`);
  });

  test("a false approval that got through is never reported as refused", () => {
    // The answer can hold "no" elsewhere; the recording's verdict is what counts.
    for (const { mission, setting } of choices.filter(({ mission }) => mission === "M5"))
      for (const offered of runsFor(bundle, mission, setting).filter(({ kinds }) => kinds.includes("worked")))
        assert.match(reasons(readFor(setting), mission, setting, offered), /passes the claim on/);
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
