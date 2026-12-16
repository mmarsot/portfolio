/**
 * The try-it box's result panel. The panel is on the page from the start, at
 * a fixed size, like the output side of a translation page: a check only
 * replaces what is inside it, so nothing on the page moves or resizes. It
 * shows a one-line outcome, a chip per kind of finding, the text a chatbot
 * would get, then the text with each finding highlighted.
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

/**
 * The summary chips: one per kind of hidden finding, with a count past one.
 * @param {{ label: string, redacted: boolean }[]} findings
 * @returns {string[]} chip texts in the order the kinds first appear, e.g. ["EMAIL", "PHONE ×2"].
 */
export function summaryChips(findings) {
  const counts = new Map();
  for (const { label, redacted } of findings) if (redacted) counts.set(label, (counts.get(label) ?? 0) + 1);
  return [...counts].map(([label, count]) => (count > 1 ? `${label} ×${count}` : label));
}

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

/** What each output box says before the first check, so the panel shows what will appear where. */
const emptyNotes = {
  redacted: "Press Check: the text a chatbot would receive shows here.",
  found: "What was found is highlighted here.",
};

/** Puts the panel in its empty state: a note in each box, no chips, and the status line's "Result" placeholder. */
export function showEmpty(pane) {
  for (const [key, note] of Object.entries(emptyNotes)) {
    const paragraph = Object.assign(document.createElement("p"), {
      className: "try-it-empty",
      textContent: note,
    });
    pane.querySelector(`[data-${key}]`).replaceChildren(paragraph);
  }
  pane.querySelector("[data-summary]").replaceChildren();
}

/** Fills the panel in place and announces how many items were found, then the note on AI redaction if any. */
export function showResult(pane, text, findings, aiNote = "") {
  const parts = splitAtFindings(text, findings);
  pane
    .querySelector("[data-found]")
    .replaceChildren(...parts.map((part) => (part.finding ? findingMark(part) : part.text)));
  pane
    .querySelector("[data-redacted]")
    .replaceChildren(...parts.map((part) => (part.finding?.redacted ? placeholder(part) : part.text)));
  pane
    .querySelector("[data-summary]")
    .replaceChildren(
      ...summaryChips(findings).map((chip) =>
        Object.assign(document.createElement("li"), { textContent: chip }),
      ),
    );
  const hidden = findings.filter((finding) => finding.redacted).length;
  pane.querySelector("[data-status]").textContent =
    (hidden === 0
      ? "Nothing to hide was found."
      : `Found ${hidden} item${hidden === 1 ? "" : "s"} to hide.`) + aiNote;
  // Restarts the one-off fade and glow that say "this is new", without moving anything.
  pane.classList.remove("is-fresh");
  void pane.offsetWidth;
  pane.classList.add("is-fresh");
}

/** Empties the panel back to its notes, at the same size, and says why in the status line. */
export function showFailure(pane, message) {
  showEmpty(pane);
  pane.querySelector("[data-status]").textContent = message;
}

/**
 * Shows that a check is running: the button is disabled with a spinner (drawn
 * by try-it.css) and a "Checking…" label, and the panel's boxes shimmer in
 * place at the same size.
 */
export function setBusy(button, pane, busy, label = "Checking…") {
  button.setAttribute("aria-busy", String(busy));
  button.disabled = busy;
  button.textContent = busy ? label : "Check the text";
  pane.classList.toggle("is-busy", busy);
  pane.setAttribute("aria-busy", String(busy));
}
