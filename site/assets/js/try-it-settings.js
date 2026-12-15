/**
 * The Settings tab of the try-it box: the rule settings of the extension
 * (categories, numbered placeholders, address countries, custom API-key
 * patterns), laid out by try-it-settings-markup.js from what the detector
 * reports it supports, and starting at its defaults. Settings live in the page
 * only: a reload restores the defaults.
 */
import { settingsMarkup } from "./try-it-settings-markup.js";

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

/** Creates an element with attributes and children; the children are text, never markup. */
function element(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

/**
 * Fills the Settings tab and calls onChange with the new settings after each change.
 * @param {HTMLElement} panel - the tab panel.
 * @param {{ categories: string[], addressCountries: string[], defaults: object }} info - from the detector.
 * @param {(settings: object) => void} onChange
 * @param {string} [aiSection] - the AI redaction section's markup, wired by the caller.
 * @returns {() => object} reads the current settings.
 */
export function setUpSettings(panel, info, onChange, aiSection) {
  // The markup holds only the page's own text and the detector's codes, escaped;
  // what a visitor types is only ever added as text (showPatterns).
  const template = document.createElement("template");
  template.innerHTML = settingsMarkup(info, aiSection);
  panel.replaceChildren(template.content);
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
            { class: "try-it-card" },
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
    const button = event.target.closest("[data-add-pattern], [data-remove], [data-reset]");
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
