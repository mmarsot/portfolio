/**
 * Part 1's pipeline explorer Play checks: Play walks the reader through every step and stops on
 * the last, Play from the end starts over, and a stop leaves the view on the step it reached.
 * Driven with Node's mock timers, in place of the browser's.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { afterEach, beforeEach, describe, mock, test } from "node:test";
import { pathToFileURL } from "node:url";
import { siteRoot } from "./site-files.mjs";

const { createStepPlay, STEP_MILLISECONDS } = await import(
  pathToFileURL(path.join(siteRoot, "assets/js/pipeline-play.js")).href
);

/** The explorer's nine steps, played the way the page plays them. */
function explorer({ start = 0 } = {}) {
  const shown = { index: start, playing: false, visited: [start] };
  const play = createStepPlay({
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
});
