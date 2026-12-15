/**
 * Settings panel checks: the markup of the try-it box's Settings tab
 * (site/assets/js/try-it-settings-markup.js), read the way a browser parses
 * it. A visitor must be able to toggle everything the detector supports, the
 * extension's AI redaction must be visibly unavailable rather than a switch
 * that does nothing, and every "?" must explain the setting beside it.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { parse } from "node-html-parser";
import { siteRoot } from "./site-files.mjs";

const siteModule = (file) => import(pathToFileURL(path.join(siteRoot, file)).href);
const { categories, addressCountries } = await siteModule("assets/js/detector/detector.min.js");
const { settingsMarkup } = await siteModule("assets/js/try-it-settings-markup.js");
const panel = parse(settingsMarkup({ categories, addressCountries }));

/** The visible name of a form control: the text of its label. */
const labelOf = (control) => panel.querySelector(`label[for="${control.id}"]`)?.text.trim();

describe("try-it settings panel", () => {
  test("every category and address country the detector supports has a named checkbox", () => {
    // A visitor can switch each of the nine categories and each country, and sees which one it is.
    for (const [name, codes] of [
      ["category", categories],
      ["country", addressCountries],
    ]) {
      for (const code of codes) {
        const checkbox = panel.querySelector(`input[type="checkbox"][name="${name}"][value="${code}"]`);
        assert.ok(checkbox, `${name} ${code} has a checkbox`);
        assert.ok(labelOf(checkbox), `${name} ${code} has a label`);
      }
    }
    assert.ok(
      panel.querySelector('input[type="checkbox"][name="pseudonymization"]'),
      "numbered placeholders",
    );
  });

  test("AI redaction says it is only in the extension, and none of its controls can be used", () => {
    // The page does not run the model: the section must not offer a switch that
    // silently does nothing, so every control in it is disabled and the reason is shown.
    const section = panel.querySelector(".try-it-extension-only");
    assert.ok(section, "the AI redaction section is there");
    assert.match(section.querySelector("h3").text, /AI redaction/);
    assert.match(section.querySelector("h3").text, /Available in the extension only/);
    const controls = section.querySelectorAll("input, select, textarea, button");
    assert.ok(controls.length > 0, "the section shows the extension's controls");
    const usable = controls.filter(
      (control) => !control.hasAttribute("disabled") && !control.closest("fieldset[disabled]"),
    );
    assert.deepEqual(
      usable.map((control) => control.outerHTML),
      [],
    );
  });

  test("every help and description a control points to is in the panel", () => {
    // A "?" or a screen reader that points at missing text would explain nothing.
    const ids = new Set(panel.querySelectorAll("[id]").map((element) => element.id));
    const missing = panel
      .querySelectorAll("[aria-describedby], [aria-labelledby]")
      .flatMap((element) =>
        `${element.getAttribute("aria-describedby") ?? ""} ${element.getAttribute("aria-labelledby") ?? ""}`
          .split(/\s+/)
          .filter(Boolean),
      )
      .filter((id) => !ids.has(id));
    assert.deepEqual(missing, []);
  });
});
