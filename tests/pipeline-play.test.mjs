/**
 * Part 1's pipeline explorer Play checks: Play walks the reader through every step and stops on
 * the last, Play from the end starts over, a stop leaves the view on the step it reached, and the
 * random-stretch step shows its draws by itself.
 * Driven with Node's mock timers, in place of the browser's.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { afterEach, beforeEach, describe, mock, test } from "node:test";
import { pathToFileURL } from "node:url";
import { siteRoot } from "./site-files.mjs";

const { createStepPlay, STEP_MILLISECONDS, TOUR_MILLISECONDS } = await import(
  pathToFileURL(path.join(siteRoot, "assets/js/pipeline-play.js")).href
);

/** The explorer's nine steps, played the way the page plays them. */
function explorer({ start = 0 } = {}) {
  const shown = { index: start, playing: false, visited: [start], stretch: "off", stretches: [] };
  const play = createStepPlay({
    tour: {
      step: 3,
      choices: ["draw-1", "draw-2"],
      read: () => shown.stretch,
      choose: (value) => {
        shown.stretch = value;
        shown.stretches.push(`${shown.index}:${value}`);
      },
    },
    count: 9,
    current: () => shown.index,
    show: (index) => {
      shown.index = index;
      shown.visited.push(index);
    },
    onChange: (playing) => {
      shown.playing = playing;
    },
  });
  return { shown, play };
}

describe("pipeline explorer Play", () => {
  beforeEach(() => mock.timers.enable({ apis: ["setInterval", "setTimeout"] }));
  afterEach(() => mock.timers.reset());

  test("Play shows every step in order and stops on the last", () => {
    // A reader who presses Play sees the whole pipeline, one step after another, and the
    // button turns back into Play at the end.
    const { shown, play } = explorer();
    play.play();
    assert.equal(shown.playing, true);
    mock.timers.tick(STEP_MILLISECONDS * 8);
    assert.deepEqual(shown.visited, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(shown.playing, false, "stopped on the last step");
    mock.timers.tick(STEP_MILLISECONDS * 3);
    assert.equal(shown.index, 8, "stays on the last step");
  });

  test("Play from the last step starts over", () => {
    // Pressing Play again after the end replays the pipeline from the raw scan.
    const { shown, play } = explorer({ start: 8 });
    play.play();
    assert.equal(shown.index, 0);
    mock.timers.tick(STEP_MILLISECONDS);
    assert.equal(shown.index, 1);
  });

  test("a stop leaves the view on the step Play had reached", () => {
    // When the reader takes over, the explorer stays where it was instead of moving on.
    const { shown, play } = explorer();
    play.play();
    mock.timers.tick(STEP_MILLISECONDS * 3);
    play.stop();
    assert.equal(shown.playing, false);
    mock.timers.tick(STEP_MILLISECONDS * 4);
    assert.equal(shown.index, 3);
  });

  test("on the random-stretch step, Play switches between the stretches by itself", () => {
    // The stretch is off until a reader picks one, so Play would show no change at step 4:
    // instead the object is stretched one way, then the other, while the step is on screen, and
    // the menu is back as the reader left it once Play moves on.
    const { shown, play } = explorer();
    play.play();
    mock.timers.tick(STEP_MILLISECONDS * 3);
    assert.equal(shown.index, 3, "on the stretch step");
    assert.equal(shown.stretch, "draw-1", "stretched as soon as the step shows");
    mock.timers.tick(TOUR_MILLISECONDS);
    assert.equal(shown.stretch, "draw-2", "then stretched the other way");
    mock.timers.tick(STEP_MILLISECONDS - TOUR_MILLISECONDS);
    assert.equal(shown.index, 4);
    assert.equal(shown.stretch, "off", "back to the reader's choice after the step");
    assert.ok(
      shown.stretches.every((entry) => entry.startsWith("3:")),
      "the stretch only moves while its step is on screen",
    );
    mock.timers.tick(STEP_MILLISECONDS * 4);
    assert.equal(shown.stretch, "off", "later steps leave it alone");
  });

  test("a stop on the stretch step keeps the stretch the reader is looking at", () => {
    // When the reader takes over mid-tour, the shape stays as it is on screen and stops moving.
    const { shown, play } = explorer();
    play.play();
    mock.timers.tick(STEP_MILLISECONDS * 3 + TOUR_MILLISECONDS);
    play.stop();
    const kept = shown.stretch;
    mock.timers.tick(STEP_MILLISECONDS * 2);
    assert.equal(shown.stretch, kept);
    assert.equal(shown.index, 3);
  });
});
