/**
 * Part 1's pipeline explorer can play its steps: Play shows each step in turn at a steady pace
 * and stops on the last one. Anything the reader does in the explorer (turning the view, a
 * knob, a step, a "next step" button) stops it, so the view stays where the reader took over.
 */
import { createPlayback } from "./company-flow/playback.js";

/** Time on each step while playing: long enough to see the change and read its one-line caption. */
export const STEP_MILLISECONDS = 4500;

/**
 * The play clock, without the page: it moves from the step shown to the last one.
 *
 * @param {object} options
 * @param {number} options.count - how many steps the explorer has.
 * @param {() => number} options.current - the step on screen, from 0.
 * @param {(index: number) => void} options.show - shows a step.
 * @param {(playing: boolean) => void} options.onChange - told when playing starts or stops.
 */
export function createStepPlay({ count, current, show, onChange }) {
  const playback = createPlayback({
    stepMilliseconds: STEP_MILLISECONDS,
    travelMilliseconds: 0,
    advance: () => {
      const next = Math.min(current() + 1, count - 1);
      show(next);
      playback.arrived(next === count - 1);
    },
    onChange,
  });

  /** Play from the last step starts over, so the button always shows the whole pipeline. */
  function play() {
    if (playback.playing()) return;
    if (current() >= count - 1) show(0);
    playback.play();
  }

  return { play, stop: playback.stop, playing: playback.playing };
}

/**
 * Adds the Play button once the viewer has drawn its step buttons. While playing, the explorer
 * has the class "playing", which runs the caption's step timer over --step-time.
 *
 * @param {HTMLElement} root - the explorer.
 * @param {HTMLElement} steps - the viewer's step buttons; the active one has the class "active".
 * @param {HTMLElement} slot - where the button goes: the head of the caption under the view.
 */
export function addPlayButton(root, steps, slot) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "play-steps";
  const stepPlay = createStepPlay({
    count: steps.children.length,
    current: () => [...steps.children].findIndex((step) => step.classList.contains("active")),
    show: (index) => steps.children[index]?.click(),
    onChange: (playing) => {
      button.textContent = playing ? "❚❚ Pause" : "▶ Play the pipeline";
      root.classList.toggle("playing", playing);
    },
  });
  root.style.setProperty("--step-time", `${STEP_MILLISECONDS}ms`);
  stepPlay.stop();
  button.addEventListener("click", () => (stepPlay.playing() ? stepPlay.stop() : stepPlay.play()));
  slot.prepend(button);

  // Only the reader's own actions stop playing: the steps Play clicks are not trusted events.
  const stopOnReader = (event) => {
    if (event.isTrusted && stepPlay.playing() && !button.contains(event.target)) stepPlay.stop();
  };
  for (const type of ["pointerdown", "wheel", "keydown", "input", "change"]) {
    root.addEventListener(type, stopOnReader, { capture: true, passive: true });
  }
}
