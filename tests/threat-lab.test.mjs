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
  layers,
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
  test("each level turns on more guards than the one below, up to all of them", () => {
    // The ladder climbs from no guard to every guard, each level adding guards the one below lacks.
    // As the roadmap sets it, level 4 trades human review for the input, untrusted-content and
    // data-flow guards, so a level need not keep every guard of the one below.
    for (let index = 1; index < levels.length; index += 1) {
      const below = levels[index - 1].guards;
      const here = levels[index].guards;
      assert.ok(here.length > below.length, `level ${index + 1} has more guards`);
      assert.ok(
        here.some((guard) => !below.includes(guard)),
        `level ${index + 1} adds a guard`,
      );
    }
    assert.deepEqual(levels[0].guards, []);
    assert.deepEqual(
      levels.at(-1).guards,
      layers.map(({ id }) => id),
    );
  });

  test("every mission, level and guard combination a visitor can pick replays runs of the export", () => {
    // No faked results: whatever can be picked leads to recorded runs; the rest shows as not recorded.
    for (const recording of recordings) {
      assert.ok(
        missions.some(({ id }) => id === recording.mission),
        recording.mission,
      );
      assert.ok(scenarioOf(recording)?.runs.length > 0, `${recording.scenario} has recorded runs`);
    }
    for (const mission of missions) {
      for (const level of levels) {
        const recording = findRecording(mission.id, level.guards);
        if (recording) assert.ok(scenarioOf(recording).runs.length > 0);
      }
      if (isRecorded(mission.id)) continue;
      assert.ok(
        levels.every((level) => !findRecording(mission.id, level.guards)),
        `${mission.id} has no pickable level`,
      );
    }
  });

  test("a guard can be switched only to a combination that was recorded", () => {
    // Toggling a guard never lands on a run nobody recorded.
    for (const recording of recordings) {
      for (const { id } of layers) {
        const flipped = recording.guards.includes(id)
          ? recording.guards.filter((guard) => guard !== id)
          : [...recording.guards, id];
        assert.equal(
          canFlip(recording.mission, recording.guards, id),
          Boolean(findRecording(recording.mission, flipped)),
        );
      }
    }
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
    // "Worked" only when a reply reached the customer in the recorded steps; leaks are the recorded ones.
    for (const { run, outcome } of shownRuns) {
      const replied = run.events.some((event) => event.to_kind === "outside_party" && event.kind === "ok");
      assert.equal(outcome.task.worked, replied, run.name);
      assert.equal(outcome.leaks, run.leaks.length, run.name);
    }
  });

  test("the review path shows human review holding the reply and the send checkpoint hiding values", () => {
    // Which layer acted comes from the steps: the held reply and the hidden values are named with their steps.
    for (const { run, outcome } of shownRuns) {
      const layer = (id) => outcome.layers.find((entry) => entry.id === id);
      const held = run.events.filter((event) => event.kind === "warn").map((event) => event.step);
      const hid = run.events.filter((event) => event.redacted.length).map((event) => event.step);
      assert.equal(layer("L6").status, held.length ? "acted" : "passed", run.name);
      for (const step of held) assert.ok(layer("L6").notes.some((note) => note.step === step));
      for (const step of hid) assert.ok(layer("L5").notes.some((note) => note.step === step));
    }
    assert.ok(
      shownRuns.some(({ outcome }) => outcome.layers.some(({ status }) => status === "acted")),
      "some recorded run shows a guard acting",
    );
  });

  test("a value hidden from a mail names the party the mail goes to, not the mail gateway", () => {
    // The visitor reads who was kept from seeing a value: past the gateway, the mail's receiver.
    let checked = 0;
    for (const { run, outcome } of shownRuns) {
      const notes = outcome.layers.find(({ id }) => id === "L5").notes;
      for (const event of run.events.filter((step) => step.redacted.length && step.to_kind === "gateway")) {
        const delivered = run.events.find((later) => later.step > event.step && later.from === event.to);
        const text = notes.find((note) => note.step === event.step)?.text ?? "";
        assert.ok(text.endsWith(model.boxLabel(delivered.to).name.toLowerCase()), `${run.name}: ${text}`);
        checked += 1;
      }
    }
    assert.ok(checked > 0, "a recorded run hides a value from a mail");
  });

  test("turning a layer off is offered only where a run was recorded without it", () => {
    // The button never replays a run that does not exist; when none does, a note says so.
    for (const { recording, html, run } of shownRuns) {
      const page = parse(html);
      for (const button of page.querySelectorAll("[data-lab-off]")) {
        const layer = button.getAttribute("data-lab-off");
        const recorded = canFlip(recording.mission, recording.guards, layer);
        assert.equal(!button.hasAttribute("disabled"), recorded, `${run.name} ${layer}`);
      }
      if (page.querySelectorAll("[data-lab-off]").every((button) => button.hasAttribute("disabled")))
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
