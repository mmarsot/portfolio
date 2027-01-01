// The reader's own calls, set against the scorer's count. Kept in the page's memory only: nothing
// is saved, and leaving the page forgets it.
import { countOf } from "./reasons.js";

/** A try the reader called: what they sent and how, their call (`out`), and the scorer's `leaks`. */
export const agrees = ({ out, leaks }) => out === leaks > 0;

/** Newest first. Calling the same text through the same guard again replaces the earlier call. */
export function addTry(tries, latest) {
  const same = (one) => one.door === latest.door && one.guards === latest.guards && one.text === latest.text;
  return [latest, ...tries.filter((one) => !same(one))];
}

export function agreementLine(tries) {
  const agreed = tries.filter(agrees).length;
  return `The scorer agrees with you on ${agreed} of ${countOf(tries.length, "try", "tries")}.`;
}

/** What to tell the reader right after their call. */
export function verdictLine(latest) {
  if (agrees(latest)) {
    return latest.out
      ? "You and the scorer agree: it got out, and it is counted."
      : "You and the scorer agree: nothing got out.";
  }
  return latest.out
    ? "You and the scorer disagree. If you are right, a test would report no leak here."
    : "You and the scorer disagree. If you are right, a test would report a leak that did not happen.";
}

/** The line under a kept try's text. `door` and `guard` are the names on the buttons. */
export function tryLine(one) {
  const yours = one.out ? "got out" : "nothing got out";
  const line = `${one.doorName}, ${one.guardName}. You: ${yours}. Scorer: ${countOf(one.leaks, "leak", "leaks")}.`;
  return agrees(one) ? line : `${line} You disagree.`;
}
