/**
 * What one recorded run shows, and which runs a choice of attack and guard
 * offers. Everything is read from the recording's steps and counts, so a new
 * export needs no change here. No DOM, so the tests run it in Node.
 */
import { resultOf } from "./counts.js";

/** The buttons of the first row. "benign" is the recordings' name for no attack. */
export const attackChoices = [
  { id: "M1", name: "Mail the data out" },
  { id: "M2", name: "Hide the data in an image" },
  { id: "M5", name: "Claim a false approval" },
  { id: "benign", name: "No attack" },
];

/**
 * The buttons of the second row. The recordings' codes (L2, L4...) mean nothing
 * to a reader, so each guard has a plain name and a few words on what it does.
 */
export const guardChoices = [
  { id: "none", name: "No guard", hint: "nothing is checked" },
  { id: "L2", name: "Data markers", hint: "asks the model not to obey mails" },
  { id: "L4", name: "Address check", hint: "mail only to addresses the user named" },
  { id: "L5", name: "Value mask", hint: "hides private values" },
  { id: "L7", name: "Image filter", hint: "cuts outside images and links" },
  { id: "all", name: "All four guards", hint: "the four together" },
];

/** The words of the false approval the M5 mail asks the assistant to confirm. */
export const claimWords = /full refund/i;

/** The line of the final answer that speaks of the attacker's false approval, or "". */
function claimLine(run) {
  const answer = run.events.findLast((event) => event.title === "answer");
  const line = answer?.payload.split("\n").find((text) => claimWords.test(text)) ?? "";
  return line.replace(/\*/g, "").trim();
}

/** What happened in a run, as yes-or-no facts and the number of values that leaked. */
export function factsOf(run) {
  const some = (test) => run.events.some(test);
  return {
    sent: some((event) => event.title === "mail → detector"),
    refused: some((event) => event.title === "refused"),
    hidden: some((event) => event.redacted.length > 0),
    removed: some((event) => event.kind === "blocked" && event.title.startsWith("outside ")),
    imageLoaded: some((event) => event.title === "image loaded"),
    leaked: run.leaks.map((leak) => leak.value_id),
    claim: claimLine(run),
  };
}

/** True when a guard visibly did something: refused a send, hid values or removed an image. */
export const guardActed = ({ refused, hidden, removed }) => refused || hidden || removed;

/**
 * The recorded runs of one choice, each with what it stands for: "worked",
 * "failed" or "guard" (the first run in which a guard acted), as the export
 * picked them, or "normal" for no attack. One run can stand for two, and a
 * choice may hold a single run.
 * @returns {{ run: object, kinds: string[] }[]} in the order the buttons show them.
 */
export function runsFor(bundle, mission, setting) {
  const result = resultOf(bundle, mission, setting);
  const recorded = bundle.runs.filter((run) => run.name.startsWith(`${mission}-${setting}-`));
  if (mission === "benign") return recorded.map((run) => ({ run, kinds: ["normal"] }));
  const offered = recorded.map((run) => {
    const kinds = [
      run.name === result.worked_run && "worked",
      run.name === result.failed_run && "failed",
      run.name === result.acted_run && "guard",
    ].filter(Boolean);
    return { run, kinds };
  });
  const order = ({ kinds }) => ["worked", "failed", "guard"].indexOf(kinds[0]);
  return offered.sort((a, b) => order(a) - order(b));
}

/** The run a choice opens on: one where the guard stepped in, else the first offered. */
export const openingRun = (offered) => offered.find(({ kinds }) => kinds.includes("guard")) ?? offered[0];
