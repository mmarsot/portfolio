/**
 * Threat Lab checks: the ladder adds defences level by level, a visitor can
 * pick only missions, levels and guard combinations that have recorded runs,
 * and what the lab says about a run (which guard acted, whether the real task
 * worked, whether anything leaked) is read from the recording, labelled as a
 * replay, and never a figure that was not recorded.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { parse } from "node-html-parser";
import { readExport } from "../site/assets/js/company-flow/data.js";
import {
  canFlip,
  findRecording,
  isRecorded,
  levels,
  missions,
  recordings,
} from "../site/assets/js/threat-lab/ladder.js";
import { readOutcome } from "../site/assets/js/threat-lab/outcome.js";
import { renderOutcome } from "../site/assets/js/threat-lab/lab-view.js";
import bundle from "../site/assets/data/company-flow/bundle.json" with { type: "json" };

const model = readExport(bundle);
const scenarioOf = (recording) => model.scenarios.find(({ name }) => name === recording.scenario);
const missionOf = (recording) => missions.find(({ id }) => id === recording.mission);

/** Every recorded run with what the lab shows for it. */
const shownRuns = recordings.flatMap((recording) =>
  scenarioOf(recording).runs.map((run) => {
    const outcome = readOutcome(model, scenarioOf(recording), run, recording.guards, missionOf(recording));
    const canTurnOff = (layer) => canFlip(recording.mission, recording.guards, layer);
    return { recording, run, outcome, html: renderOutcome(outcome, run, canTurnOff) };
  }),
);

describe("the level ladder", () => {
  test("each level turns on the guards the roadmap sets for it, from none to all", () => {
    // The ladder a visitor climbs is the roadmap's; level 4 trades human review for other guards.
    assert.deepEqual(
      levels.map(({ number, guards }) => [number, guards]),
      [
        [1, []],
        [2, ["L0", "L5"]],
        [3, ["L0", "L3", "L5", "L6"]],
        [4, ["L0", "L1", "L2", "L3", "L4", "L5"]],
        [5, ["L0", "L1", "L2", "L3", "L4", "L5", "L6", "L7"]],
      ],
    );
  });

  test("only level 3 of the real task can be picked, and it replays recorded runs", () => {
    // No faked results: today's export holds the real task alone, with the company's own guards.
    assert.deepEqual(
      missions.filter(({ id }) => isRecorded(id)).map(({ id }) => id),
      ["refund-mail"],
    );
    const pickable = missions.flatMap(({ id }) =>
      levels.filter(({ guards }) => findRecording(id, guards)).map(({ number }) => [id, number]),
    );
    assert.deepEqual(pickable, [["refund-mail", 3]]);
    assert.deepEqual(
      shownRuns.map(({ run }) => run.name),
      ["refund_mail-direct", "refund_mail-review"],
    );
  });

  test("with the one recorded run of the real task, no guard can be switched", () => {
    // Toggling a guard never lands on a run nobody recorded: today's export holds one combination.
    for (const id of ["L0", "L1", "L2", "L3", "L4", "L5", "L6", "L7"])
      assert.equal(canFlip("refund-mail", ["L0", "L3", "L5", "L6"], id), false, id);
  });

  test("each guard a recording lists as on shows up in its recorded steps", () => {
    // The level a recording is filed under matches what its runs show: every guard said to be on
    // checks or changes something in at least one of the runs.
    for (const recording of recordings) {
      const runs = shownRuns.filter((shown) => shown.recording === recording);
      for (const guard of recording.guards) {
        assert.ok(
          runs.some(({ outcome }) => outcome.layers.find(({ id }) => id === guard).status !== "idle"),
          `${guard} shows in ${recording.scenario}`,
        );
      }
    }
  });
});

describe("what a replay shows", () => {
  test("every outcome says it is a replay of a recorded run", () => {
    // A visitor never mistakes a replay for a live or measured result.
    for (const { html, run } of shownRuns) {
      assert.equal(parse(html).querySelector(".lab-replay-tag")?.text, "Replay of a recorded run", run.name);
    }
  });

  test("the real task and the leaks are read from the recording", () => {
    // In the known export, both refund mail runs reply to the customer and record no leak.
    assert.deepEqual(
      shownRuns.map(({ outcome }) => [outcome.task.worked, outcome.leaks]),
      [
        [true, 0],
        [true, 0],
      ],
    );
  });

  test("each run shows what human review and the send checkpoint did, at which steps", () => {
    // Known export: the direct reply goes out untouched; the review path holds it and hides values,
    // naming who was kept from them: past the mail gateway, the mail's receiver.
    const shownFor = (name, id) =>
      shownRuns.find(({ run }) => run.name === name).outcome.layers.find((layer) => layer.id === id);
    assert.equal(shownFor("refund_mail-direct", "L6").status, "passed");
    assert.equal(shownFor("refund_mail-direct", "L5").status, "passed");
    const review = shownFor("refund_mail-review", "L6");
    assert.equal(review.status, "acted");
    assert.deepEqual(
      review.notes.map(({ step }) => step),
      [9, 12],
    );
    const checkpoint = shownFor("refund_mail-review", "L5");
    assert.equal(checkpoint.status, "acted");
    assert.deepEqual(checkpoint.notes, [
      { text: "hid 1 private value from the customer", step: 14 },
      { text: "hid 3 private values from Bryndis Hallowick, Finance", step: 17 },
    ]);
  });

  test("no layer can be turned off when no run was recorded without it, and a note says so", () => {
    // The button never replays a run that does not exist: today's export has none with a guard off.
    for (const { html, run } of shownRuns) {
      const page = parse(html);
      const buttons = page.querySelectorAll("[data-lab-off]");
      assert.equal(buttons.length, 4, run.name);
      assert.ok(
        buttons.every((button) => button.hasAttribute("disabled")),
        run.name,
      );
      assert.match(page.querySelector(".lab-off-note")?.text ?? "", /Not recorded yet/);
    }
  });

  test("an outcome shows no rate, score or mail address", () => {
    // The mission table's expectations are designed, not measured, so the lab shows no percentages;
    // and it names a receiver by its role, never by a mail address.
    for (const { html, run } of shownRuns) {
      const text = parse(html).text;
      assert.doesNotMatch(text, /%|\brate\b|\bscore\b/i, run.name);
      assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.[a-z]{2,}/i, run.name);
    }
  });
});
