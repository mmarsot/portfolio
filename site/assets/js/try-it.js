/**
 * The try-it box on the Insusty Privacy Coach page. It runs the extension's
 * rule-based detector (./detector/detector.min.js, built output) on the
 * visitor's text in a worker of this page (./detector-worker.js), under the
 * settings of its Settings tab (./try-it-settings.js), then shows what was
 * found and what a chatbot would receive in a result panel that never
 * changes size (./try-it-result.js). The text is never sent anywhere.
 * If the visitor downloads the extension's on-device model and turns AI
 * redaction on (./try-it-private-ai.js), the model checks the text too, in
 * another worker of this page; that download is the only request the box
 * makes to another origin.
 */
import { createDetector } from "./detector-client.js";
import { AI_TEXT_LIMIT, createPrivateAi, privateAiSupport } from "./private-ai-client.js";
import { privateAiMarkup, setUpPrivateAi } from "./try-it-private-ai.js";
import { examples } from "./try-it-examples.js";
import { setBusy, showEmpty, showFailure, showResult } from "./try-it-result.js";
import { setUpSettings } from "./try-it-settings.js";

// Re-exported for the tests, which check the highlighted and redacted views.
export { splitAtFindings } from "./try-it-result.js";

/** What the status line says when a check fails, by DetectorError reason. */
const FAILURE_MESSAGES = {
  timeout:
    "The check took too long and was stopped. A custom pattern in Settings is probably too slow on this text: change or remove it, then check again.",
  unavailable: "The detector could not be loaded. Reload the page and try again.",
  failed: "The check failed. Try again, or reset the settings.",
};

/**
 * Makes the tab buttons switch panels, with the arrow, Home and End keys
 * moving between tabs as in the WAI-ARIA tabs pattern.
 * @param {HTMLElement} tabList - the element with role="tablist".
 * @param {(tab: HTMLElement) => void} onSelect - called when a tab is shown.
 */
function setUpTabs(tabList, onSelect) {
  const tabs = [...tabList.querySelectorAll('[role="tab"]')];
  const select = (selected) => {
    for (const tab of tabs) {
      const isSelected = tab === selected;
      tab.setAttribute("aria-selected", String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden = !isSelected;
    }
    onSelect(selected);
  };
  // Only the selected tab is in the Tab order; the arrow keys reach the others.
  for (const tab of tabs) tab.tabIndex = tab.getAttribute("aria-selected") === "true" ? 0 : -1;
  tabList.addEventListener("click", (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) select(tab);
  });
  tabList.addEventListener("keydown", (event) => {
    const index = tabs.indexOf(document.activeElement);
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
    if (index < 0 || next === undefined) return;
    event.preventDefault();
    const tab = tabs[(next + tabs.length) % tabs.length];
    tab.focus();
    select(tab);
  });
}

/** Wires the tabs, examples, settings and check button, then reveals the box (it stays hidden without JavaScript). */
function setUp(box) {
  const form = box.querySelector("form");
  const textArea = form.querySelector("textarea");
  const status = box.querySelector("[data-status]");
  const pane = box.querySelector("[data-pane]");
  const checkButton = form.querySelector("[data-check]");
  const busy = (isBusy, label) => setBusy(checkButton, pane, isBusy, label);
  const settingsPanel = box.querySelector("[data-settings]");
  const detector = createDetector({
    startWorker: () => new Worker(new URL("./detector-worker.js", import.meta.url), { type: "module" }),
  });
  // The model's worker starts only when the visitor chooses to download the model.
  const aiSupport = privateAiSupport();
  const aiClient = createPrivateAi({
    startWorker: () => new Worker(new URL("./private-ai-worker.js", import.meta.url), { type: "module" }),
  });
  let privateAi = { active: () => false };
  // Until the Settings tab is built, checks use the extension's defaults.
  let readSettings = () => undefined;
  let settingsBuilt;
  let checkedText;
  let latestCheck = 0;

  const check = async (text) => {
    // Only the latest check is shown, when a settings change starts one before the last has ended.
    const thisCheck = ++latestCheck;
    status.textContent = "Checking…";
    busy(true);
    try {
      // The rules run first in their own time-limited worker, so a slow custom
      // pattern is stopped there before the model's worker runs the same rules.
      const settings = readSettings();
      const { findings } = await detector.check(text, settings);
      const { note, aiFindings } = await aiCheck(text, settings);
      if (thisCheck !== latestCheck) return;
      checkedText = text;
      busy(false);
      showResult(pane, text, aiFindings ?? findings, note);
    } catch (error) {
      if (thisCheck !== latestCheck) return;
      checkedText = undefined;
      busy(false);
      showFailure(pane, FAILURE_MESSAGES[error.reason] ?? FAILURE_MESSAGES.failed);
    }
  };

  /** The model's check when AI redaction is on; a failure or a long text leaves the rules' result. */
  const aiCheck = async (text, settings) => {
    if (!privateAi.active()) return {};
    if (text.length > AI_TEXT_LIMIT)
      return {
        note: ` AI redaction checks texts up to ${AI_TEXT_LIMIT} characters, so this one had the rule-based check only.`,
      };
    status.textContent = "Checking with AI…";
    busy(true, "Checking with AI…");
    try {
      return {
        aiFindings: (await aiClient.check(text, settings)).findings,
        note: " AI redaction checked it too.",
      };
    } catch (error) {
      return { note: ` AI redaction failed, so this is the rule-based result: ${error.message}` };
    }
  };

  /** Builds the Settings tab once the detector says what it supports; a change re-checks the shown text. */
  const loadSettings = () =>
    (settingsBuilt ??= detector.load().then(
      (info) => {
        const recheck = () => {
          if (checkedText !== undefined) check(checkedText);
        };
        readSettings = setUpSettings(settingsPanel, info, recheck, privateAiMarkup(aiSupport));
        if (aiSupport.supported) privateAi = setUpPrivateAi(settingsPanel, aiClient, recheck);
      },
      () => {
        settingsBuilt = undefined;
        settingsPanel.querySelector("p").textContent = FAILURE_MESSAGES.unavailable;
      },
    ));

  const exampleText = (button) => examples[button.dataset.example];
  const exampleButtons = [...form.querySelectorAll("[data-example]")];
  for (const button of exampleButtons) {
    button.addEventListener("click", () => {
      textArea.value = exampleText(button);
      form.requestSubmit();
    });
  }
  // Starts with the first example, so one click on Check shows what the box does.
  if (textArea.value === "" && exampleButtons.length > 0) textArea.value = exampleText(exampleButtons[0]);
  // The detector is loaded on first use, so visitors who never try the box do not download it.
  textArea.addEventListener("focus", loadSettings, { once: true });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    loadSettings();
    check(textArea.value);
  });
  // Ctrl+Enter (Cmd+Enter on a Mac) checks the text, as in chat boxes; Enter alone still makes a new line.
  textArea.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      form.requestSubmit();
    }
  });
  setUpTabs(box.querySelector('[role="tablist"]'), (tab) => {
    if (tab.getAttribute("aria-controls") === settingsPanel.id) loadSettings();
  });
  showEmpty(pane);
  box.querySelector("[data-no-script]").hidden = true;
  box.querySelector("[data-box]").hidden = false;
}

// Runs only in a browser, so the tests can import splitAtFindings in Node.
if (typeof document !== "undefined") {
  const box = document.getElementById("try-it");
  if (box) setUp(box);
}
