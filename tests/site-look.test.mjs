/**
 * Look and layout checks: the site's fonts are files of the site (no font
 * service) and come with their licences, each project card and each card on
 * the home page leading to a section opens its page through one card-wide link
 * with a decorative preview, home and Blog cards with a link open the same way
 * and cards without one offer nothing to tap, a press shows on every page unless
 * reduced motion is asked for, and the try-it box comes right after the
 * project page's introduction, where a visitor finds it without scrolling far.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { listPages, listSiteFiles, readPage, resolveToFile, siteRoot } from "./site-files.mjs";

const stylesheets = listSiteFiles().filter((file) => file.endsWith(".css"));
const fonts = listSiteFiles("assets/fonts").filter((file) => file.endsWith(".woff2"));

/** The text of every stylesheet a page loads. */
function pageCss(page) {
  return readPage(page)
    .querySelectorAll("link[rel='stylesheet']")
    .map((link) => readFileSync(path.join(siteRoot, path.dirname(page), link.getAttribute("href")), "utf8"))
    .join("\n");
}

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

  test("each project card and home page section card opens its page, with a decorative preview", () => {
    // The whole card opens its page through one card-wide link; a project's
    // status line may add links of its own, drawn above that link so each
    // stays clickable. The preview picture repeats the title, so screen readers
    // skip it.
    const projectCards = readPage("projects/index.html").querySelectorAll(".project-card");
    const sectionCards = readPage("index.html").querySelectorAll(".door-card");
    assert.ok(projectCards.length > 0, "the Projects page has project cards");
    assert.equal(sectionCards.length, 3, "the home page leads to Research, Blog and Projects");
    const cards = [...projectCards, ...sectionCards];
    for (const card of cards) {
      assert.equal(card.querySelectorAll("a.card-link").length, 1, "one card-wide link per card");
      const otherLinks = card.querySelectorAll("a:not(.card-link)");
      assert.ok(
        otherLinks.every((link) => link.closest(".project-status")),
        "other links sit in the status line",
      );
      for (const image of card.querySelectorAll("img")) assert.equal(image.getAttribute("alt"), "");
    }
    for (const card of sectionCards) {
      const preview = card.querySelector("img.door-thumb");
      assert.ok(preview, `${card.querySelector("h3").text.trim()} shows a picture`);
    }
  });

  test("a tap anywhere on a home or Blog card opens what its title names", () => {
    // Tapping a card's picture or text works like tapping its title. A part link
    // inside a card still opens its own part, and a card with nothing to open
    // (private code, a post still to come) offers nothing to tap.
    const lists = [
      ["index.html", ".work-card"],
      ["blog/index.html", ".post-card"],
    ];
    for (const [page, selector] of lists) {
      const cards = readPage(page).querySelectorAll(selector);
      assert.ok(cards.length > 0, `${page} has cards`);
      for (const card of cards) {
        const title = card.querySelector("h3 a, h4 a");
        if (!title) {
          assert.equal(card.querySelectorAll("a").length, 0, `${page}: a card without a title link`);
          continue;
        }
        assert.ok(title.classList.contains("card-link"), `${page}: ${title.text.trim()}`);
        assert.equal(card.querySelectorAll("a.card-link").length, 1, "one card-wide link per card");
        const otherLinks = card.querySelectorAll("a:not(.card-link)");
        assert.ok(otherLinks.every((link) => link.closest(".work-parts")));
      }
      const css = pageCss(page);
      assert.match(css, /\.card-link::after\s*{[^}]*inset:\s*0/, `${page} stretches the link over the card`);
      if (page === "index.html") assert.match(css, /\.work-parts a\s*{[^}]*z-index:\s*1/);
    }
  });

  test("a press shows on every page, unless the visitor asked for less motion", () => {
    // On a phone there is no hover: buttons, menu links and cards give a little
    // under the finger. Where the device asks for reduced motion nothing moves.
    // Prettier closes a top-level block with a brace at the start of a line.
    const motionBlock = /@media \(prefers-reduced-motion: no-preference\) \{\n[\s\S]*?\n\}/g;
    for (const page of listPages()) {
      const css = pageCss(page);
      const inMotionBlocks = css.match(motionBlock)?.join("\n") ?? "";
      for (const pressed of ["button:active", ".site-nav a:active", ".card-link:active"]) {
        assert.ok(inMotionBlocks.includes(pressed), `${page}: ${pressed} gives under a press`);
      }
      assert.doesNotMatch(css.replace(motionBlock, ""), /^\s*scale:/m, `${page}: movement outside the query`);
    }
  });

  test("the try-it box comes right after the project page's introduction", () => {
    // The demo is the first thing after the intro, not four sections down.
    const sections = readPage("projects/insusty-privacy-coach/index.html").querySelectorAll("main > section");
    assert.ok(sections[0].classList.contains("hero"), "the page starts with its introduction");
    assert.equal(sections[1].getAttribute("id"), "try-it");
  });
});
