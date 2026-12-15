/**
 * Settings panel checks: the markup of the try-it box's Settings tab
 * (site/assets/js/try-it-settings-markup.js), read the way a browser parses
 * it, with the AI redaction section in both its forms
 * (site/assets/js/try-it-private-ai.js). A visitor must be able to toggle
 * everything the detector supports; AI redaction must offer the model download
 * where it can run and be visibly unavailable elsewhere, never a switch that
 * does nothing; and every "?" must explain the setting beside it.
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
const { privateAiMarkup } = await siteModule("assets/js/try-it-private-ai.js");
const reason = "This looks like a phone or tablet, which has too little memory for the model.";
const panelWith = (support) =>
  parse(settingsMarkup({ categories, addressCountries }, privateAiMarkup(support)));
const panel = panelWith({ supported: false, reason });
const livePanel = panelWith({ supported: true });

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

  test("where the model cannot run, AI redaction says why and none of its settings can be used", () => {
    // The section must not offer a switch that silently does nothing: it is marked
    // "Available in the extension only", gives the device's reason, and every control is disabled.
    const section = panel.querySelector(".try-it-extension-only");
    assert.ok(section, "the AI redaction section is there");
    assert.match(section.querySelector("h3").text, /AI redaction/);
    assert.match(section.querySelector("h3").text, /Available in the extension only/);
    assert.ok(section.text.includes(reason), "the reason is shown");
    const controls = section.querySelectorAll("input, select, textarea, button:not(.try-it-help-button)");
    assert.ok(controls.length > 0, "the section shows the extension's controls");
    const usable = controls.filter((control) => !control.hasAttribute("disabled"));
    assert.deepEqual(
      usable.map((control) => control.outerHTML),
      [],
    );
  });

  test("where the model can run, the only way to start is the explicit download", () => {
    // Nothing is fetched until the visitor presses the download button, which states the
    // size; the AI switch stays disabled, saying why, until the model has loaded.
    assert.equal(livePanel.querySelector(".try-it-extension-only"), null);
    const download = livePanel.querySelector("[data-ai-load]");
    assert.equal(download.text.trim(), "Download the model (about 446 MB)");
    const aiSwitch = livePanel.querySelector("#try-it-ai-enabled");
    assert.ok(aiSwitch.hasAttribute("disabled"));
    assert.match(livePanel.querySelector('label[for="try-it-ai-enabled"]').text, /Download the model first/);
    assert.ok(
      livePanel.querySelector('[data-ai-status][role="status"]'),
      "progress and failures are announced",
    );
  });

  test("every help and description a control points to is in the panel", () => {
    // A "?" or a screen reader that points at missing text would explain nothing.
    for (const each of [panel, livePanel]) {
      const ids = new Set(each.querySelectorAll("[id]").map((element) => element.id));
      const missing = each
        .querySelectorAll("[aria-describedby], [aria-labelledby]")
        .flatMap((element) =>
          `${element.getAttribute("aria-describedby") ?? ""} ${element.getAttribute("aria-labelledby") ?? ""}`
            .split(/\s+/)
            .filter(Boolean),
        )
        .filter((id) => !ids.has(id));
      assert.deepEqual(missing, []);
    }
  });
});
