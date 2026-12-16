/**
 * Try-it box checks: the box on the Insusty Privacy Coach page runs the
 * extension's compiled detector on what a visitor types, so its examples must
 * show the detector at work, and what it shows must be what the extension
 * would send.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { readPage, siteRoot } from "./site-files.mjs";

const page = readPage("projects/insusty-privacy-coach/index.html");
const box = page.getElementById("try-it");
const siteModule = (file) => import(pathToFileURL(path.join(siteRoot, file)).href);
const { configure, defaultSettings, redact } = await siteModule("assets/js/detector/detector.min.js");
// The page applies the extension's defaults before the first check; so do these tests.
configure(defaultSettings());
const { splitAtFindings } = await siteModule("assets/js/try-it.js");
const { examples: exampleTexts } = await siteModule("assets/js/try-it-examples.js");

/** Each example the box offers, by the label on its button, with the text the button loads. */
const examples = (box?.querySelectorAll("[data-example]") ?? []).map((button) => ({
  name: button.text.trim(),
  text: exampleTexts[button.getAttribute("data-example")],
}));

describe("try-it box", () => {
  test("the project page has the box and offers examples", () => {
    // Guards the checks below from passing on a page without the box.
    assert.ok(box, "the page has an element with id try-it");
    assert.ok(examples.length > 0);
  });

  test("every example button loads an example", () => {
    // A visitor clicking an example gets text to check, not an empty box.
    const empty = examples.filter(({ text }) => !text);
    assert.deepEqual(empty, []);
  });

  test("every example shows something hidden, and no hidden value survives", async () => {
    // The made-up examples demonstrate the detector: each finds something,
    // and the text a chatbot would get no longer contains what was found.
    for (const { name, text } of examples) {
      const { redacted, findings } = await redact(text);
      const hidden = findings.filter((finding) => finding.redacted);
      assert.ok(hidden.length > 0, `${name}: nothing found`);
      for (const finding of hidden) {
        const value = text.slice(finding.start, finding.end);
        assert.ok(!redacted.includes(value), `${name}: "${finding.label}" value still in the output`);
      }
    }
  });

  test("the highlighted view keeps the text and the redacted view matches the detector", async () => {
    // What the box shows is faithful: the highlights cover the visitor's text
    // unchanged, and the redacted view is exactly what the extension would send.
    for (const { name, text } of examples) {
      const { redacted, findings } = await redact(text);
      const parts = splitAtFindings(text, findings);
      assert.equal(parts.map((part) => part.text).join(""), text, name);
      const shown = parts.map((part) => (part.finding?.redacted ? part.finding.replacement : part.text));
      assert.equal(shown.join(""), redacted, name);
    }
  });

  test("text with nothing sensitive comes back unchanged", async () => {
    // A harmless prompt is not mangled: no false alarm on ordinary words and numbers.
    const text = "Plan a three-day trip to Lisbon in May for 2 adults, budget around 900 euros.";
    const { redacted, findings } = await redact(text);
    assert.deepEqual(findings, []);
    assert.equal(redacted, text);
  });

  test("without JavaScript the box stays hidden and a note says why", () => {
    // A visitor with scripts off sees an explanation, not tabs and a form that do nothing.
    assert.ok(
      box.querySelector("[data-box]")?.hasAttribute("hidden"),
      "the tabs and panels are hidden in the markup",
    );
    const note = box.querySelector("[data-no-script]");
    assert.ok(note && !note.hasAttribute("hidden"), "the no-script note is visible in the markup");
  });

  test("every tab controls a panel of the box", () => {
    // Clicking a tab shows its panel; a tab pointing nowhere would leave the box blank.
    const tabs = box.querySelectorAll('[role="tab"]');
    assert.ok(tabs.length >= 2, "the box has a Check and a Settings tab");
    for (const tab of tabs) {
      const panel = page.getElementById(tab.getAttribute("aria-controls"));
      assert.equal(panel?.getAttribute("role"), "tabpanel", tab.text.trim());
      // A form cannot take the tab panel role: screen readers would announce it as neither.
      assert.notEqual(panel.tagName, "FORM", `${tab.text.trim()} panel is not the form itself`);
    }
  });
});
