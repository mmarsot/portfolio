/**
 * The try-it box on the Insusty Privacy Coach page. It runs the extension's
 * rule-based detector (./detector/detector.min.js, built output) on the
 * visitor's text inside the page, then shows what was found and what a
 * chatbot would receive. Nothing is sent anywhere: the detector makes no
 * network request, and this file only loads it from the site.
 */

/**
 * Splits a text at its findings, in order, so each found value can be shown
 * highlighted and each redacted one replaced. Overlapping findings keep the
 * first one, as the redaction does.
 * @param {string} text - the text that was checked.
 * @param {{ start: number, end: number, label: string, redacted: boolean, replacement: string }[]} findings
 * @returns {({ text: string } | { text: string, finding: object })[]} parts covering the whole text.
 */
export function splitAtFindings(text, findings) {
  const parts = [];
  let cursor = 0;
  for (const finding of [...findings].sort((a, b) => a.start - b.start)) {
    if (finding.start < cursor) continue;
    if (finding.start > cursor) parts.push({ text: text.slice(cursor, finding.start) });
    parts.push({ text: text.slice(finding.start, finding.end), finding });
    cursor = finding.end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  return parts;
}

/** The detector is loaded on first use, so visitors who never try the box do not download it. */
let detectorLoading;
const loadDetector = () => (detectorLoading ??= import("./detector/detector.min.js"));

/** A highlighted finding: the value, then its label, so the label is read out too. */
function findingMark(part) {
  const mark = document.createElement("mark");
  mark.className = part.finding.redacted ? "finding" : "finding finding-kept";
  const label = document.createElement("span");
  label.className = "finding-label";
  label.textContent = part.finding.redacted ? part.finding.label : `${part.finding.label}, left visible`;
  mark.append(part.text, " ", label);
  return mark;
}

/** A placeholder in the redacted text, styled so it stands out from the kept text. */
function placeholder(part) {
  const element = document.createElement("span");
  element.className = "placeholder";
  element.textContent = part.finding.replacement;
  return element;
}

/** Fills the two result panels and announces how many items were found. */
function showResult(box, text, findings) {
  const parts = splitAtFindings(text, findings);
  box
    .querySelector("[data-found]")
    .replaceChildren(...parts.map((part) => (part.finding ? findingMark(part) : part.text)));
  box
    .querySelector("[data-redacted]")
    .replaceChildren(...parts.map((part) => (part.finding?.redacted ? placeholder(part) : part.text)));
  const hidden = findings.filter((finding) => finding.redacted).length;
  box.querySelector("[data-status]").textContent =
    hidden === 0 ? "Nothing to hide was found." : `Found ${hidden} item${hidden === 1 ? "" : "s"} to hide.`;
  box.querySelector("[data-result]").hidden = false;
}

/** Wires the examples and the check button, then reveals the box (it stays hidden without JavaScript). */
function setUp(box) {
  const form = box.querySelector("form");
  const textArea = form.querySelector("textarea");
  const status = box.querySelector("[data-status]");
  const exampleText = (button) => document.getElementById(button.dataset.example).content.textContent.trim();
  const exampleButtons = [...form.querySelectorAll("[data-example]")];
  for (const button of exampleButtons) {
    button.addEventListener("click", () => {
      textArea.value = exampleText(button);
      form.requestSubmit();
    });
  }
  // Starts with the first example, so one click on Check shows what the box does.
  if (textArea.value === "" && exampleButtons.length > 0) textArea.value = exampleText(exampleButtons[0]);
  textArea.addEventListener("focus", loadDetector, { once: true });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const text = textArea.value;
    status.textContent = "Checking…";
    try {
      const { redact } = await loadDetector();
      const { findings } = await redact(text);
      showResult(box, text, findings);
    } catch {
      detectorLoading = undefined;
      status.textContent = "The detector could not be loaded. Reload the page and try again.";
    }
  });
  box.querySelector("[data-no-script]").hidden = true;
  form.hidden = false;
}

// Runs only in a browser, so the tests can import splitAtFindings in Node.
if (typeof document !== "undefined") {
  const box = document.getElementById("try-it");
  if (box) setUp(box);
}
