/**
 * Workflow player replay clock checks: Play moves through the steps, stops
 * on its own once the last message has arrived, and a Pause then Play never
 * gets cut short by a stop planned for the earlier play. Driven with Node's
 * mock timers, in place of the browser's.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { afterEach, beforeEach, describe, mock, test } from "node:test";
import { pathToFileURL } from "node:url";
import { siteRoot } from "./site-files.mjs";

const { createPlayback } = await import(
  pathToFileURL(path.join(siteRoot, "assets/js/company-flow/playback.js")).href
);

/** A run of five steps played the way player.js plays it: show, then report arrival. */
function replay({ steps = 5 } = {}) {
  const shown = { index: 0, playing: false };
  const playback = createPlayback({
    stepMilliseconds: 2400,
    travelMilliseconds: 1100,
    advance: () => {
      shown.index = Math.min(shown.index + 1, steps - 1);
      playback.arrived(shown.index === steps - 1);
    },
    onChange: (playing) => {
      shown.playing = playing;
    },
  });
  return { shown, playback, steps };
}

describe("workflow player replay clock", () => {
  beforeEach(() => mock.timers.enable({ apis: ["setInterval", "setTimeout"] }));
  afterEach(() => mock.timers.reset());

  test("Play steps through the run and stops once the last message has arrived", () => {
    // The visitor sees every step in turn, and Play turns back into Play at the end.
    const { shown, playback } = replay();
    playback.play();
    assert.equal(shown.playing, true);
    mock.timers.tick(2400 * 4);
    assert.equal(shown.index, 4, "reached the last step");
    assert.equal(shown.playing, true, "still playing while the last message travels");
    mock.timers.tick(1100);
    assert.equal(shown.playing, false, "stopped once it arrived");
  });

  test("Pause then Play right after the last step keeps playing", () => {
    // The bug this guards against: a stop planned when the last step showed
    // fired after the visitor had paused and played again, stopping the new
    // replay at its first step.
    const { shown, playback } = replay();
    playback.play();
    mock.timers.tick(2400 * 4);
    assert.equal(shown.index, 4);
    playback.stop();
    shown.index = 0; // Play from the end starts over, as player.js does.
    playback.play();
    mock.timers.tick(1100);
    assert.equal(shown.playing, true, "the old stop did not fire");
    mock.timers.tick(2400);
    assert.equal(shown.index, 1, "the new replay moved on");
  });

  test("loading another path cancels the stop planned for the last one", () => {
    // player.js stops the replay when another path loads; a stop left over
    // from the old path must not stop the next Play.
    const { shown, playback } = replay();
    playback.play();
    mock.timers.tick(2400 * 4);
    playback.stop();
    shown.index = 0;
    mock.timers.tick(500);
    playback.play();
    mock.timers.tick(2000);
    assert.equal(shown.playing, true);
  });
});
