/**
 * The Settings tab of the try-it box: the rule settings of the extension
 * (categories, numbered placeholders, address countries, custom API-key
 * patterns), built from what the detector reports it supports and starting at
 * its defaults. Settings live in the page only: a reload restores the defaults.
 */

/** Names and help as the extension's settings show them, in English. */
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

/**
 * Why a custom pattern cannot be added, or undefined when it can. The pattern
 * is only compiled here, never run, so a slow pattern cannot freeze the page.
 * @param {string} name - the pattern's display name.
 * @param {string} pattern - a regular expression source, as typed.
 * @param {{ name: string }[]} existing - the patterns already added.
 * @returns {string | undefined} the problem, in words a visitor can act on.
 */
export function patternProblem(name, pattern, existing) {
  if (!name.trim()) return "Give the pattern a name, such as the service its keys belong to.";
  const key = name.trim().toLocaleLowerCase();
  if (existing.some((item) => item.name.toLocaleLowerCase() === key))
    return "A pattern with this name is already added.";
  if (!pattern) return "Type a regular expression for the key.";
  try {
    new RegExp(pattern, "g");
  } catch (error) {
    return `This pattern cannot be used. ${error.message}.`;
  }
  return undefined;
}

/** Creates an element with attributes (a property when it is one, such as checked) and children. */
function element(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (name in node && typeof value !== "string") node[name] = value;
    else node.setAttribute(name, value);
  }
  node.append(...children);
  return node;
}

/**
 * A checkbox with its name and, when given, a line of help under it. The help
 * is its description, not part of its name, so a screen reader reads the name first.
 */
function checkbox(name, value, label, help) {
  const id = `try-it-${name}-${value}`;
  const input = element("input", { type: "checkbox", id, name, value });
  const option = element("div", { class: "try-it-option" }, input, element("label", { for: id }, label));
  if (help) {
    input.setAttribute("aria-describedby", `${id}-help`);
    option.append(element("small", { id: `${id}-help` }, help));
  }
  return option;
}

/** The fieldsets of the panel; values are filled in by show(). */
function buildPanel(info) {
  return [
    element(
      "fieldset",
      {},
      element("legend", {}, "Categories to redact"),
      ...info.categories.map((code) => checkbox("category", code, ...(CATEGORY_TEXT[code] ?? [code]))),
    ),
    element(
      "fieldset",
      {},
      element("legend", {}, "Placeholders"),
      checkbox(
        "pseudonymization",
        "on",
        "Numbered placeholders",
        "Redact to [EMAIL_1], [EMAIL_2]… instead of [EMAIL]; the same value keeps its number within one check.",
      ),
    ),
    element(
      "fieldset",
      {},
      element("legend", {}, "Address countries"),
      ...info.addressCountries.map((code) => checkbox("country", code, COUNTRY_NAMES[code] ?? code)),
    ),
    element(
      "fieldset",
      {},
      element("legend", {}, "Custom API-key patterns"),
      element(
        "p",
        { class: "muted" },
        "Regular expressions for key formats the built-in rules miss, looked for while Secret is on. A pattern named like a built-in one, such as OpenAI or AWS, replaces it.",
      ),
      element("ul", { class: "try-it-patterns" }),
      element("label", { for: "try-it-pattern-name" }, "Name"),
      element("input", { id: "try-it-pattern-name", type: "text", autocomplete: "off" }),
      element("label", { for: "try-it-pattern" }, "Pattern"),
      element("input", { id: "try-it-pattern", type: "text", autocomplete: "off", spellcheck: false }),
      element("p", { class: "try-it-error", role: "alert" }),
      element("button", { type: "button", "data-add-pattern": "" }, "Add pattern"),
    ),
    element("button", { type: "button", "data-reset": "" }, "Reset to the extension's defaults"),
  ];
}

/**
 * Fills the Settings tab and calls onChange with the new settings after each change.
 * @param {HTMLElement} panel - the tab panel.
 * @param {{ categories: string[], addressCountries: string[], defaults: object }} info - from the detector.
 * @param {(settings: object) => void} onChange
 * @returns {() => object} reads the current settings.
 */
export function setUpSettings(panel, info, onChange) {
  panel.replaceChildren(...buildPanel(info));
  const inputs = (name) => [...panel.querySelectorAll(`input[name="${name}"]`)];
  const nameInput = panel.querySelector("#try-it-pattern-name");
  const patternInput = panel.querySelector("#try-it-pattern");
  const error = panel.querySelector(".try-it-error");
  let custom = [];

  const read = () => ({
    categories: Object.fromEntries(inputs("category").map((input) => [input.value, input.checked])),
    pseudonymization: inputs("pseudonymization")[0].checked,
    addressCountries: inputs("country")
      .filter((input) => input.checked)
      .map((input) => input.value),
    apiProviders: { custom: custom.map((item) => ({ ...item })) },
  });

  /** Shows the added patterns as text (never as markup), each with a Remove button. */
  const showPatterns = () => {
    panel
      .querySelector(".try-it-patterns")
      .replaceChildren(
        ...custom.map((item, index) =>
          element(
            "li",
            {},
            element("strong", {}, item.name),
            ": ",
            element("code", {}, item.pattern),
            " ",
            element("button", { type: "button", "data-remove": String(index) }, `Remove ${item.name}`),
          ),
        ),
      );
  };

  const show = (settings) => {
    for (const input of inputs("category")) input.checked = settings.categories[input.value] !== false;
    inputs("pseudonymization")[0].checked = settings.pseudonymization;
    for (const input of inputs("country")) input.checked = settings.addressCountries.includes(input.value);
    custom = settings.apiProviders.custom.map((item) => ({ ...item }));
    showPatterns();
  };

  const addPattern = () => {
    const problem = patternProblem(nameInput.value, patternInput.value, custom);
    error.textContent = problem ?? "";
    if (problem) return;
    custom.push({ name: nameInput.value.trim(), pattern: patternInput.value });
    nameInput.value = patternInput.value = "";
    showPatterns();
    onChange(read());
  };

  show(info.defaults);
  panel.addEventListener("change", (event) => {
    if (event.target.name) onChange(read());
  });
  panel.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-add-pattern")) return addPattern();
    if (button.hasAttribute("data-remove")) {
      custom.splice(Number(button.dataset.remove), 1);
      showPatterns();
      // The button is gone with its row, so focus goes back to where patterns are typed.
      nameInput.focus();
    }
    if (button.hasAttribute("data-reset")) {
      error.textContent = "";
      show(info.defaults);
    }
    onChange(read());
  });
  // Enter in a pattern field adds the pattern, as in a one-field form.
  for (const input of [nameInput, patternInput]) {
    input.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      addPattern();
    });
  }
  return read;
}
