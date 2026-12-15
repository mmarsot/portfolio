/**
 * The AI redaction section of the try-it box's Settings tab: the extension's
 * private AI, its on-device model, at the extension's defaults. On a laptop or
 * desktop that can run it, the visitor can download the model (an explicit
 * step: nothing is fetched before) and then turn AI redaction on; the model
 * runs in this page, through ./private-ai-client.js. Where it cannot run, the
 * section is greyed out, marked "Available in the extension only", and says why.
 */
import { escape, help, switchCard } from "./try-it-settings-markup.js";

/** The model and custom label the extension starts with; the tests check them against the bundle. */
export const MODEL = { name: "GLiNER2 PII (307M)", megabytes: 446 };
export const DEFAULT_LABEL = {
  name: "Name",
  label: "NAME",
  prompt: "A person's name.",
  examples: ["Claire Dubois", "Jonathan Reyes", "Mr. Okafor"],
};
const STORE_URL =
  "https://chromewebstore.google.com/detail/insusty-privacy-coach/agifmckknghpkmdopklihblgpmbheagi";
const SUMMARY =
  "After the rule-based check, AI looks for your custom labels. It can only hide more, never less.";
const DOWNLOAD_LABEL = `Download the model (about ${MODEL.megabytes} MB)`;

/** What the extension shows under its AI switch, at its defaults. */
const modelRows = () => `
  <div class="try-it-row">
    <span class="try-it-row-title">Where review runs:</span> On this device
    ${help("try-it-ai-runs-on-help", "Where review runs", "In the extension, a connected model can review prompts instead; it sends them to that provider, so this page does not offer it.")}
  </div>
  <div class="try-it-row"><span class="try-it-row-title">Model:</span> ${escape(MODEL.name)}</div>
  <div class="try-it-row"><span class="try-it-row-title">Custom labels</span></div>
  <div class="try-it-label-card">
    <strong>${escape(DEFAULT_LABEL.name)}</strong> <code>[${escape(DEFAULT_LABEL.label)}]</code>
    <small>${escape(DEFAULT_LABEL.prompt)} Examples: ${escape(DEFAULT_LABEL.examples.join(", "))}</small>
  </div>`;

/**
 * The section's markup.
 * @param {{ supported: boolean, reason?: string }} support - from privateAiSupport().
 * @returns {string} HTML for the section.
 */
export function privateAiMarkup(support) {
  if (!support.supported)
    return `
  <section class="try-it-section try-it-extension-only" aria-labelledby="try-it-ai-title" aria-describedby="try-it-ai-note">
    <h3 id="try-it-ai-title">AI redaction <span class="try-it-badge">Available in the extension only</span></h3>
    <p id="try-it-ai-note" class="try-it-note">${escape(support.reason)} On a laptop or desktop, this page can download the extension's on-device model and run it here. <a href="${STORE_URL}">Install the extension</a> to use AI redaction.</p>
    <div class="try-it-panel">
      ${switchCard({ id: "try-it-ai-enabled", title: "AI redaction", summary: SUMMARY, disabled: true })}
      ${modelRows()}
    </div>
  </section>`;
  return `
  <section class="try-it-section" aria-labelledby="try-it-ai-title">
    <h3 id="try-it-ai-title">AI redaction <span class="try-it-badge">Optional download</span></h3>
    <p class="try-it-note">After the rule-based check, the extension's on-device model looks for your custom labels, such as names. It runs in this page: your text never leaves this browser. Only the model is downloaded, from Hugging Face, and only once you choose to: about ${MODEL.megabytes} MB, saved in this browser for your next visit. <a href="../../assets/js/private-ai/THIRD_PARTY_NOTICES.txt">The licences of its runtime</a>; the model is licensed Apache-2.0.</p>
    <div class="try-it-panel">
      <div class="try-it-ai-load">
        <button type="button" data-ai-load>${DOWNLOAD_LABEL}</button>
        <button type="button" data-ai-cancel hidden>Cancel</button>
        <progress max="100" value="0" aria-label="Model download" data-ai-progress hidden></progress>
        <p class="try-it-ai-status" role="status" data-ai-status></p>
      </div>
      ${switchCard({ id: "try-it-ai-enabled", title: "AI redaction", summary: "Download the model first to turn this on.", disabled: true })}
      ${modelRows()}
      <button type="button" data-ai-remove hidden>Remove the saved model</button>
    </div>
  </section>`;
}

const megabytes = (bytes) => Math.round(bytes / 1e6);

/**
 * Wires the live section: download, progress, cancel, the AI switch and
 * removing the saved model. Reset turns AI redaction off, the extension's default.
 * @param {HTMLElement} panel - the Settings tab, with the section from privateAiMarkup().
 * @param {ReturnType<import("./private-ai-client.js").createPrivateAi>} client
 * @param {() => void} onChange - called when what a check does changes.
 * @returns {{ active: () => boolean }} whether checks should use the model.
 */
export function setUpPrivateAi(panel, client, onChange) {
  const find = (selector) => panel.querySelector(selector);
  const [load, cancel, remove, progress, status] = ["load", "cancel", "remove", "progress", "status"].map(
    (name) => find(`[data-ai-${name}]`),
  );
  const aiSwitch = find("#try-it-ai-enabled");
  const summary = aiSwitch.closest("label").querySelector("small");
  let stopped = false;

  const showSaved = (saved) => {
    load.textContent = saved ? "Load the saved model" : DOWNLOAD_LABEL;
    remove.hidden = !saved;
  };
  client.saved().then(
    (saved) => {
      showSaved(saved);
      if (saved) status.textContent = "The model is saved in this browser: loading it downloads nothing.";
    },
    () => {},
  );
  client.onStop = (error) => {
    aiSwitch.checked = false;
    aiSwitch.disabled = true;
    summary.textContent = "Load the model again to turn this on.";
    load.hidden = false;
    client.saved().then(showSaved, () => {});
    status.textContent = `The model stopped: ${error.message} Load it again to use AI redaction. The rule-based check still works.`;
    onChange();
  };

  const showProgress = ({ loaded, total, saved }) => {
    progress.value = Math.min(100, (loaded / total) * 100);
    status.textContent =
      loaded >= total
        ? "Preparing the model…"
        : `${saved >= loaded ? "Reading the saved model" : "Downloading the model"}: ${megabytes(loaded)} of ${megabytes(total)} MB`;
  };

  load.addEventListener("click", async () => {
    stopped = false;
    load.hidden = remove.hidden = true;
    cancel.hidden = progress.hidden = false;
    progress.value = 0;
    status.textContent = "Starting…";
    try {
      await client.load(showProgress);
      aiSwitch.disabled = false;
      aiSwitch.checked = true;
      summary.textContent = SUMMARY;
      status.textContent = "The model is ready, and AI redaction is on.";
      remove.hidden = false;
      onChange();
    } catch (error) {
      status.textContent = stopped
        ? "The download was stopped."
        : `The model could not run in this browser: ${error.message} The rule-based check still works.`;
      load.hidden = false;
    } finally {
      cancel.hidden = progress.hidden = true;
    }
  });
  cancel.addEventListener("click", () => {
    stopped = true;
    client.cancel();
  });
  remove.addEventListener("click", async () => {
    await client.remove();
    aiSwitch.checked = false;
    aiSwitch.disabled = true;
    summary.textContent = "Download the model first to turn this on.";
    showSaved(false);
    load.hidden = false;
    status.textContent = "The saved model was removed from this browser.";
    onChange();
  });
  aiSwitch.addEventListener("change", onChange);
  panel.addEventListener("click", (event) => {
    if (event.target.closest("[data-reset]")) aiSwitch.checked = false;
  });
  return { active: () => client.ready && aiSwitch.checked };
}
