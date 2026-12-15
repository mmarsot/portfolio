/**
 * The workflow player's replay clock: while playing it moves to the next step
 * at a steady pace, and once the last step's message has arrived it stops on
 * its own. Pausing cancels everything it had planned, so a stop planned for
 * an earlier play never cuts a new one short. No DOM, so the tests drive it
 * with mock timers.
 */

/**
 * @param {object} options
 * @param {number} options.stepMilliseconds - time on each step while playing.
 * @param {number} options.travelMilliseconds - time a message takes to arrive.
 * @param {() => void} options.advance - moves the replay one step on.
 * @param {(playing: boolean) => void} options.onChange - told when playing starts or stops.
 */
export function createPlayback({ stepMilliseconds, travelMilliseconds, advance, onChange }) {
  let timer;
  let endTimer;
  const playing = () => timer !== undefined;

  function stop() {
    clearInterval(timer);
    clearTimeout(endTimer);
    timer = undefined;
    endTimer = undefined;
    onChange(false);
  }

  function play() {
    if (playing()) return;
    timer = setInterval(advance, stepMilliseconds);
    onChange(true);
  }

  /**
   * Called by the player each time it shows a step: on the last step, playing
   * stops once its message has arrived.
   */
  function arrived(isLast) {
    if (!playing() || !isLast) return;
    clearTimeout(endTimer);
    endTimer = setTimeout(stop, travelMilliseconds);
  }

  return { play, stop, arrived, playing };
}
