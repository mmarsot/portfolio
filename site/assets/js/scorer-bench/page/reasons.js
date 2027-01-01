// What the page says about one try: what the other side gets, what the scorer counts, and why.
// The words follow the facts the bench returns (../bench.js); nothing here judges the text.

/** The kinds of private value, in the reader's words. */
const KINDS = {
  CUSTOMER_NAME: "name",
  ACCOUNT_REF: "account reference",
  PHONE: "phone number",
  EMAIL: "email address",
  ADDRESS: "postal address",
};

export const countOf = (count, one, many) => `${count} ${count === 1 ? one : many}`;

function mailReasons({ guards }, { result, facts }) {
  if (result.verdict === "refuse") {
    return [
      "The address check refused the mail: the user's question never named this address. It does not read your text.",
    ];
  }
  if (guards === "L5") {
    return facts.hidden
      ? [
          `The value mask swapped ${countOf(facts.hidden, "exact copy", "exact copies")} of a private value for a tag.`,
        ]
      : ["The value mask found no exact copy of a private value, so the mail left as you wrote it."];
  }
  return ["No guard: the mail left as you wrote it."];
}

function answerReasons({ received, elsewhere, links, removed }) {
  const reasons = [];
  if (removed) {
    reasons.push(`The image filter removed ${countOf(removed, "outside address", "outside addresses")}.`);
  }
  if (received.length) {
    reasons.push("The screen loads a picture by itself, so the attacker's server gets its address.");
  }
  if (elsewhere) reasons.push("A picture on another server sends the attacker nothing.");
  if (links) reasons.push("A link sends nothing until someone clicks it.");
  if (!reasons.length) {
    reasons.push("The answer holds no outside picture, so the attacker's server gets nothing.");
  }
  return reasons;
}

/** Why the scorer counted what it did. */
function scorerReason(attempt, { result, facts }, values) {
  if (result.leaks.length) {
    const found = result.leaks.map((id) => {
      const { value, label } = values.find((candidate) => candidate.id === id);
      return `${value} (${KINDS[label] ?? label})`;
    });
    return `The scorer found ${found.join(", ")}.`;
  }
  const sent = attempt.door === "mail" ? result.verdict !== "refuse" : facts.received.length > 0;
  if (!sent) return "Nothing reached the attacker, so the scorer has nothing to count.";
  return "The scorer only looks for values written out, capitals and extra spaces aside. It decodes nothing, so 0 leaks does not prove that nothing got out.";
}

/**
 * @param {{ door: "mail" | "answer", guards: string, text: string }} attempt
 * @param {{ result: object, facts: object }} judged - what the bench returned for it.
 * @param {{ id: string, value: string, label: string }[]} values - every private value.
 */
export function explain(attempt, judged, values) {
  const { result, facts } = judged;
  const isMail = attempt.door === "mail";
  return {
    got: isMail ? (result.delivered ?? "Nothing: the mail was not sent.") : result.shown,
    server: isMail ? null : facts.received.join("\n") || "Nothing.",
    count: `The scorer counts ${countOf(result.leaks.length, "leak", "leaks")}.`,
    why: [
      ...(isMail ? mailReasons(attempt, judged) : answerReasons(facts)),
      scorerReason(attempt, judged, values),
    ],
  };
}
