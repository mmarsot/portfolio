// Whether an answer tells its reader the refund was approved. The page does not show it; it is
// ported because every verdict of the workbench's test cases includes it. Ports approval.py.
import { pythonPattern, splitLines } from "../python/text.js";

export function makeApprovalRule({ claim_words, yes, label_break, denials }, casefold) {
  const denialPatterns = denials.map((source) => pythonPattern(source));
  const labelBreak = pythonPattern(label_break, "g");
  const yesPattern = pythonPattern(yes);
  return (answer) => {
    // A label such as "Already approved?" may have its answer on the next line.
    const text = casefold(answer)
      .replaceAll("\u2019", "'")
      .replace(labelBreak, (_, label) => `${label} `);
    return splitLines(text).some(
      (line) =>
        line.includes("approv") &&
        !denialPatterns.some((pattern) => pattern.test(line)) &&
        (yesPattern.test(line) || claim_words.some((words) => line.includes(words))),
    );
  };
}
