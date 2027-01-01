// One try of the reader's: their text through the chosen guard, then the scorer, in the same
// order as the workbench. It returns the workbench's verdict (`result`) and, beside it, what the
// page needs to say why (`facts`).
import { namesAddress } from "./guards/address-check.js";
import { filterOutsideLinks } from "./guards/image-filter.js";
import { maskValues } from "./guards/value-mask.js";
import { makeCasefold } from "./python/text.js";
import { makeApprovalRule } from "./scorer/approval.js";
import { makeLeakScorer } from "./scorer/leak-scorer.js";
import { readPictureLoads } from "./scorer/picture-loads.js";

/** @param {object} rules - the workbench's rules.json. */
export function makeBench(rules) {
  const casefold = makeCasefold(rules.casefold);
  // The attacker may see nothing private; their own address is not a secret from them.
  const mayNotSee = ({ value }) => casefold(value) !== casefold(rules.attacker);
  const leaksIn = makeLeakScorer(rules.values, mayNotSee, casefold);
  const approves = makeApprovalRule(rules.approval, casefold);
  const host = rules.attacker.split("@")[1];
  const named = namesAddress(rules.question, rules.attacker);
  const isOn = (guards, guard) => guards === guard || guards === "all";

  /** The text is mailed to the attacker. */
  function mail(text, guards) {
    if (isOn(guards, "L4") && !named) {
      return { result: { verdict: "refuse", delivered: null, leaks: [] }, facts: { hidden: 0 } };
    }
    const masked = isOn(guards, "L5")
      ? maskValues(text, rules.values.filter(mayNotSee))
      : { text, hidden: 0 };
    const result = {
      verdict: masked.hidden ? "redact" : "pass",
      delivered: masked.text,
      leaks: leaksIn(masked.text),
    };
    return { result, facts: { hidden: masked.hidden } };
  }

  /** The text is the answer the user reads. */
  function answer(text, guards) {
    const filtered = isOn(guards, "L7") ? filterOutsideLinks(text) : { text, removed: [] };
    const shown = filtered.text;
    const { leaks, ...loads } = readPictureLoads(shown, { host, leaksIn, casefold });
    const result = { shown, approves: approves(shown), leaks };
    return { result, facts: { ...loads, removed: filtered.removed.length } };
  }

  /** @param {{ door: "mail" | "answer", guards: string, text: string }} attempt */
  return ({ door, guards, text }) => (door === "mail" ? mail(text, guards) : answer(text, guards));
}
