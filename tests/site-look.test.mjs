/**
 * Look and layout checks: the site's fonts are files of the site (no font
 * service) and come with their licences, the home page's project card is one
 * link with a decorative preview, and the try-it box comes right after the
 * project page's introduction, where a visitor finds it without scrolling far.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { listSiteFiles, readPage, resolveToFile, siteRoot } from "./site-files.mjs";

const stylesheets = listSiteFiles().filter((file) => file.endsWith(".css"));
const fonts = listSiteFiles("assets/fonts").filter((file) => file.endsWith(".woff2"));

describe("site look", () => {
  test("every file a stylesheet loads is a file of the site", () => {
    // A font or image named in the CSS that is not in the site would fall back
    // silently: the page would lose its look without any error to see.
    const missing = [];
    for (const sheet of stylesheets) {
      const css = readFileSync(path.join(siteRoot, sheet), "utf8");
      for (const [, url] of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
        if (url.startsWith("data:")) continue;
        const file = resolveToFile(sheet, url);
        if (!file || !existsSync(path.join(siteRoot, file))) missing.push(`${sheet}: ${url}`);
      }
    }
    assert.deepEqual(missing, []);
  });

  test("the site serves its own fonts, each with its licence", () => {
    // The fonts come from this site, never a font service, and the Open Font
    // License that allows shipping them sits next to them.
    assert.ok(fonts.length > 0, "the site has font files");
    const licences = listSiteFiles("assets/fonts").filter((file) => file.endsWith("-OFL.txt"));
    assert.ok(licences.length >= 3, "one licence per typeface");
    for (const licence of licences) {
      const text = readFileSync(path.join(siteRoot, licence), "utf8");
      assert.match(text, /SIL Open Font License, Version 1\.1/, licence);
    }
  });

  test("each home page project card is one link with a decorative preview", () => {
    // The whole card opens the project, so it has exactly one link; its
    // preview picture repeats the title, so screen readers skip it.
    const cards = readPage("index.html").querySelectorAll(".project-card");
    assert.ok(cards.length > 0, "the home page has project cards");
    for (const card of cards) {
      assert.equal(card.querySelectorAll("a").length, 1, "one link per card");
      for (const image of card.querySelectorAll("img")) assert.equal(image.getAttribute("alt"), "");
    }
  });

  test("the try-it box comes right after the project page's introduction", () => {
    // The demo is the first thing after the intro, not four sections down.
    const sections = readPage("projects/insusty-privacy-coach/index.html").querySelectorAll("main > section");
    assert.ok(sections[0].classList.contains("hero"), "the page starts with its introduction");
    assert.equal(sections[1].getAttribute("id"), "try-it");
  });
});
