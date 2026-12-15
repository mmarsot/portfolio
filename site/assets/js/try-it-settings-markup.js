/**
 * The markup of the try-it box's Settings tab, laid out as the extension's
 * own settings are: titled sections, each a panel of cards, with a "?" beside
 * a setting whose name needs explaining. It is plain HTML text, so the tests
 * can read it as a visitor's browser would; try-it-settings.js renders it and
 * wires it. Names and help are the extension's English ones.
 */

/** Each category's name and, for those whose name needs explaining, its help. */
const CATEGORY_TEXT = {
  SECRET: [
    "Secret",
    "API keys, access tokens, passwords, private keys, and credentials in connection strings or URLs.",
  ],
  FINANCIAL: [
    "Financial",
    "IBANs, BIC codes, payment card numbers, card security codes and expiry dates, and, after their label, bank account numbers, US routing numbers, and PINs.",
  ],
  NATIONAL_ID: [
    "National ID",
    "French social security numbers (NIR), US Social Security numbers, UK NHS and National Insurance numbers, passport numbers, and, after their label, customer, member, medical record, driver's licence, ID card, and tax numbers.",
  ],
  DATE_OF_BIRTH: ["Date of birth"],
  PHONE: ["Phone"],
  EMAIL: ["Email"],
  ADDRESS: ["Address"],
  IP: ["IP address", "IPv4, IPv6, and MAC addresses."],
  COMPANY_ID: ["Company ID", "French company numbers: SIREN, SIRET, and VAT (TVA) numbers."],
};
const COUNTRY_NAMES = { FR: "France", US: "United States", CA: "Canada", AU: "Australia" };
/** The extension's on-device models, the default first, as its Model menu lists them. */
const MODEL_NAMES = ["GLiNER2 PII (307M)", "GLiNER2 Multi (307M)", "Small (360M)"];
const STORE_URL =
  "https://chromewebstore.google.com/detail/insusty-privacy-coach/agifmckknghpkmdopklihblgpmbheagi";

/** Escapes text for HTML, so no value can turn into markup. */
const escape = (value) => String(value).replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

/** A "?" button that shows the help beside a setting; screen readers read it as the setting's description. */
const help = (id, about, text) => `
  <span class="try-it-help">
    <button type="button" class="try-it-help-button" aria-label="About ${escape(about)}" aria-describedby="${id}">?</button>
    <span id="${id}" class="try-it-tooltip" role="tooltip">${escape(text)}</span>
  </span>`;

/** A card holding one checkbox: the extension's category and country cards. */
function card(name, value, label, helpText) {
  const id = `try-it-${name}-${value}`;
  const described = helpText ? ` aria-describedby="${id}-help"` : "";
  return `
    <div class="try-it-card">
      <label for="${id}"><input type="checkbox" id="${id}" name="${name}" value="${escape(value)}"${described} /> ${escape(label)}</label>
      ${helpText ? help(`${id}-help`, label, helpText) : ""}
    </div>`;
}

/** A switch card: a checkbox, its name in bold and one line under it. */
function switchCard({ id, name, title, summary, helpText, disabled = false }) {
  return `
    <div class="try-it-switch-row">
      <label class="try-it-switch" for="${id}">
        <input type="checkbox" id="${id}"${name ? ` name="${name}"` : ""}${disabled ? " disabled" : ""}${helpText ? ` aria-describedby="${id}-help"` : ""} />
        <span><strong>${escape(title)}</strong><small>${escape(summary)}</small></span>
      </label>
      ${helpText ? help(`${id}-help`, title, helpText) : ""}
    </div>`;
}

/** The rule settings the box applies: categories, placeholders and address countries. */
const redactionSection = (info) => `
  <section class="try-it-section" aria-labelledby="try-it-redaction-title">
    <h3 id="try-it-redaction-title">Redaction</h3>
    <div class="try-it-panel">
      <div class="try-it-row">
        <span id="try-it-categories-title" class="try-it-row-title">Categories to redact</span>
        ${help("try-it-categories-help", "Categories to redact", "A category that is off is still highlighted, marked left visible, but the chatbot gets it unchanged. IP address and Company ID are only looked for while on.")}
      </div>
      <div class="try-it-cards" role="group" aria-labelledby="try-it-categories-title">
        ${info.categories.map((code) => card("category", code, ...(CATEGORY_TEXT[code] ?? [code]))).join("")}
      </div>
      ${switchCard({
        id: "try-it-pseudonymization",
        name: "pseudonymization",
        title: "Numbered placeholders",
        summary:
          "Redact to [EMAIL_1], [EMAIL_2]… instead of [EMAIL]; the same value keeps its number within one check.",
        helpText:
          "On: each redacted value becomes a numbered placeholder, and the same value gets the same one. Off: every value of a type is replaced by the same placeholder.",
      })}
      <div class="try-it-row">
        <span id="try-it-countries-title" class="try-it-row-title">Address countries</span>
        ${help("try-it-countries-help", "Address countries", "Postal addresses are looked for in the formats of the countries ticked. The extension sets this in its settings file; its default is France.")}
      </div>
      <div class="try-it-cards" role="group" aria-labelledby="try-it-countries-title">
        ${info.addressCountries.map((code) => card("country", code, COUNTRY_NAMES[code] ?? code)).join("")}
      </div>
    </div>
  </section>`;

/** Custom API-key patterns, which the extension reads from its settings file. */
const patternsSection = () => `
  <section class="try-it-section" aria-labelledby="try-it-patterns-title">
    <h3 id="try-it-patterns-title">Custom API-key patterns</h3>
    <div class="try-it-panel">
      <p class="try-it-note">Regular expressions for key formats the built-in rules miss, looked for while Secret is on. A pattern named like a built-in one, such as OpenAI or AWS, replaces it.</p>
      <ul class="try-it-patterns"></ul>
      <div class="try-it-pattern-fields">
        <label for="try-it-pattern-name">Name</label>
        <input id="try-it-pattern-name" type="text" autocomplete="off" />
        <label for="try-it-pattern">Pattern</label>
        <input id="try-it-pattern" type="text" autocomplete="off" spellcheck="false" />
      </div>
      <p class="try-it-error" role="alert"></p>
      <button type="button" data-add-pattern>Add pattern</button>
    </div>
  </section>`;

/**
 * Private AI, as the extension shows it at its defaults. This page does not
 * load the model, so every control is disabled and the section says so: no
 * control here may look as if it changed what the box finds.
 */
const aiSection = () => `
  <section class="try-it-section try-it-extension-only" aria-labelledby="try-it-ai-title" aria-describedby="try-it-ai-note">
    <h3 id="try-it-ai-title">AI redaction <span class="try-it-badge">Available in the extension only</span></h3>
    <p id="try-it-ai-note" class="try-it-note">This page runs the rule-based detector only. AI redaction runs a 446 MB model on your own device, so it is shown here as the extension has it, switched off. <a href="${STORE_URL}">Install the extension</a> to use it.</p>
    <div class="try-it-panel">
      ${switchCard({ id: "try-it-ai-enabled", title: "AI redaction", summary: "After the rule-based check, AI looks for your custom labels. It can only hide more, never less.", disabled: true })}
      <fieldset class="try-it-runs-on" disabled>
        <legend class="try-it-row-title">Where review runs</legend>
        <label class="try-it-card"><input type="radio" name="try-it-ai-runs-on" checked /> On this device</label>
        <label class="try-it-card"><input type="radio" name="try-it-ai-runs-on" /> Connected model <span class="try-it-badge">Sends prompts</span></label>
      </fieldset>
      <div class="try-it-row">
        <label class="try-it-row-title" for="try-it-ai-model">Model</label>
        <select id="try-it-ai-model" disabled>
          ${MODEL_NAMES.map((model) => `<option>${escape(model)}</option>`).join("")}
        </select>
      </div>
      <div class="try-it-row"><span class="try-it-row-title">Custom labels</span></div>
      <div class="try-it-label-card">
        <strong>Name</strong> <code>[NAME]</code>
        <small>A person's name, such as Mr. Okafor.</small>
      </div>
    </div>
  </section>`;

/**
 * The Settings tab's markup.
 * @param {{ categories: string[], addressCountries: string[] }} info - what the detector supports.
 * @returns {string} HTML for the tab panel.
 */
export const settingsMarkup = (info) =>
  `${redactionSection(info)}${patternsSection()}${aiSection()}
  <button type="button" data-reset>Reset to the extension's defaults</button>`;
