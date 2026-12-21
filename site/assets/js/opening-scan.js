/**
 * The opening chair of part 1 (an <figure class="opening-figure"> holding a <pc-view>): once,
 * when the page opens, a scan line passes down the chair, frame by frame, and the answer
 * "chair" lights up after it. Then everything rests; only the reader moves the chair. Readers
 * who ask for less motion, and pages without this script, see the read chair and the answer
 * at once: the markup's own frame is the last one.
 */

/** Time between two frames of the scan: ten frames read the chair in about a second and a half. */
export const STEP_MS = 150;

/** If the viewer never draws (the bundle fails to load), the answer still lights up after this. */
export const FALLBACK_MS = 6000;

/**
 * Plays the scan once on one figure.
 * @param {HTMLElement} figure - the opening figure.
 * @param {{ reduceMotion: boolean, every?: typeof setInterval, stop?: typeof clearInterval,
 *   later?: typeof setTimeout }} options - the reader's motion setting, and timers (for tests).
 * @returns {boolean} true when the scan was started.
 */
export function playScan(
  figure,
  { reduceMotion, every = setInterval, stop = clearInterval, later = setTimeout },
) {
  const viewer = figure?.querySelector("pc-view");
  if (!viewer || reduceMotion) return false;
  const finish = () => {
    figure.dataset.scan = "done";
  };
  figure.dataset.scan = "running";
  // Before the bundle arrives, so the first drawing is the empty scan, not the finished chair.
  viewer.setAttribute("frame", "0");
  later(finish, FALLBACK_MS);
  viewer.addEventListener(
    "pcview-ready",
    () => {
      let frame = 0;
      const timer = every(() => {
        frame += 1;
        viewer.setAttribute("frame", String(frame));
        if (frame >= viewer.frames - 1) {
          stop(timer);
          finish();
        }
      }, STEP_MS);
    },
    { once: true },
  );
  return true;
}

if (typeof document !== "undefined") {
  playScan(document.querySelector(".opening-figure"), {
    reduceMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  });
}
