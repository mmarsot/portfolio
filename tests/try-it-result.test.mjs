/**
 * Try-it result panel checks: the result sits in a panel that is part of the
 * box from the start, like the output side of a translation page, so pressing
 * Check fills it in place instead of adding content that pushes the page
 * around. The panel leads with the outcome, then the text a chatbot would get.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { readPage, siteRoot } from "./site-files.mjs";

const pagePath = "projects/insusty-privacy-coach/index.html";
const page = readPage(pagePath);
const box = page.getElementById("try-it");
const pane = box?.querySelector("[data-pane]");
const siteModule = (file) => import(pathToFileURL(path.join(siteRoot, file)).href);
const { configure, defaultSettings, redact } = await siteModule("assets/js/detector/detector.min.js");
configure(defaultSettings());
const { summaryChips } = await siteModule("assets/js/try-it-result.js");
const { examples } = await siteModule("assets/js/try-it-examples.js");

describe("try-it result panel", () => {
  test("the result panel is part of the box before any check", () => {
    // Nothing appears out of nowhere when Check is pressed: the panel and both
    // of its views are in the box from the start, shown and hidden with it.
    assert.ok(pane, "the box has a result panel");
    assert.ok(pane.closest("[data-box]"), "the panel is inside the box, so it shows with the box");
    for (const view of ["[data-status]", "[data-summary]", "[data-redacted]", "[data-found]"]) {
      const element = pane.querySelector(view);
      assert.ok(element, `${view} is in the panel`);
      assert.ok(!element.hasAttribute("hidden"), `${view} is not hidden`);
    }
  });

  test("the outcome comes first, then what a chatbot would get, then what was found", () => {
    // A visitor reads the answer before the details: the summary line and
    // chips, then the redacted text, then the highlighted original.
    const views = ["data-status", "data-summary", "data-redacted", "data-found"];
    const name = (element) =>
      element.tagName === "H3" ? element.text.trim() : views.find((view) => element.hasAttribute(view));
    const order = pane.querySelectorAll("[data-status], [data-summary], h3, [data-redacted], [data-found]");
    assert.deepEqual(order.map(name), [
      "data-status",
      "data-summary",
      "What the chatbot would get",
      "data-redacted",
      "What it found",
      "data-found",
    ]);
  });

  test("the status line announces the result to screen readers", () => {
    // The result is filled in place without moving focus, so a screen reader
    // hears the outcome from a live region instead.
    assert.equal(pane.querySelector("[data-status]").getAttribute("role"), "status");
  });

  test("the chips name each kind of finding once, with a count past one", async () => {
    // The customer e-mail example shows one chip per kind of thing hidden, in
    // the order they appear, so the outcome reads at a glance.
    const { findings } = await redact(examples["example-customer"]);
    assert.deepEqual(summaryChips(findings), ["FINANCIAL", "PHONE", "EMAIL", "ADDRESS"]);
    const twice = [
      { label: "EMAIL", redacted: true },
      { label: "PHONE", redacted: false },
      { label: "EMAIL", redacted: true },
    ];
    assert.deepEqual(summaryChips(twice), ["EMAIL ×2"], "a value left visible gets no chip");
  });
});
