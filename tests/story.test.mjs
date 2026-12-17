/**
 * One story across the site: the home page introduction names the research
 * themes and leads to them, the skills and the other pages use the same theme
 * names, every paper states the author's role the same way everywhere, and no
 * page spends a sentence narrating its own sections.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { listPages, readPage, resolveToFile } from "./site-files.mjs";

const home = readPage("index.html");
const hero = home.querySelector("main .hero");
const themes = home.querySelectorAll("#work .theme");
const themeNames = themes.map((theme) => theme.querySelector("h3")?.text.trim() ?? "");

/**
 * The page's visible text with its whitespace collapsed, for phrase searches.
 * @param {import("node-html-parser").HTMLElement | null} element - a page or part of one.
 * @returns {string} the text.
 */
const textOf = (element) => (element?.text ?? "").replace(/\s+/g, " ");

describe("the home page introduction", () => {
  test("it names the same three themes as the theme sections, in order, and each name leads to its theme", () => {
    // The first screen tells the story the themes then detail, and a click jumps to the matching card.
    assert.equal(themeNames.length, 3, "the home page shows three themes");
    const areas = hero.querySelectorAll(".role-list a");
    assert.deepEqual(
      areas.map((link) => link.text.trim()),
      themeNames,
    );
    areas.forEach((link, index) => assert.equal(link.getAttribute("href"), `#${themes[index].id}`));
  });

  test("it leads to no page that the header menu already leads to", () => {
    // The header and "Where to go next" carry Research, Blog and Projects; the introduction keeps to the profiles.
    const linked = (element) =>
      element.querySelectorAll("a[href]").map((link) => link.getAttribute("href").split("#")[0]);
    const menu = new Set(
      linked(home.querySelector(".site-header nav")).map((url) => resolveToFile("index.html", url)),
    );
    const repeated = linked(hero)
      .filter((url) => url !== "")
      .filter((url) => menu.has(resolveToFile("index.html", url)));
    assert.deepEqual(repeated, []);
  });
});

describe("theme names across the site", () => {
  test("the skill groups are named after the themes, beside one general machine learning group", () => {
    // A reader connects each skill group to the theme it serves.
    const groups = home.querySelectorAll(".skill-groups dt").map((name) => name.text.trim());
    const unknown = groups.filter((name) => name !== "Machine learning" && !themeNames.includes(name));
    assert.deepEqual(unknown, []);
    assert.ok(groups.filter((name) => themeNames.includes(name)).length >= 2, "most groups follow a theme");
  });

  test("the Research page says which themes followed the PhD, by their home page names", () => {
    // The Research page is the PhD's; a visitor who lands there from a search still learns where the work went next.
    const later = themes
      .filter((theme) => !/foundation/i.test(theme.querySelector(".theme-stage")?.text))
      .map((theme) => theme.querySelector("h3").text.trim());
    assert.ok(later.length >= 2, "two themes followed the PhD");
    const sincePhd = textOf(readPage("research/index.html").getElementById("since-phd"));
    for (const name of later) assert.match(sincePhd, new RegExp(name, "i"));
  });

  test("the Blog introduction names every home theme", () => {
    // A reader of the Blog sees which themes the posts belong to, in the words the home page uses.
    const lead = textOf(readPage("blog/index.html").querySelector("main .lead"));
    for (const name of themeNames) assert.match(lead, new RegExp(name, "i"));
  });
});

describe("papers and figures", () => {
  test("every paper in Selected work states the author's role, as its Research card does", () => {
    // A peer sees whether each paper is first-authored without opening the Research page.
    const research = readPage("research/index.html");
    const papers = themes
      .flatMap((theme) => theme.querySelectorAll(".work-card h4 a[href]"))
      .filter((link) => /^research\/#paper-/.test(link.getAttribute("href")));
    assert.ok(papers.length >= 4, "the 3D theme lists the papers");
    for (const link of papers) {
      const card = research.getElementById(link.getAttribute("href").split("#")[1]);
      const role = card
        .querySelectorAll(".badge:not(.badge-venue)")
        .map((badge) => badge.text.trim())
        .find((text) => /author/i.test(text));
      const note = link.closest(".work-card").querySelector(".work-meta")?.text ?? "";
      assert.ok(role, `${card.id} shows a role`);
      assert.match(note, new RegExp(role, "i"), `${link.text.trim()} states "${role}"`);
    }
  });

  test("figure credits name their source in words, not by an arXiv number", () => {
    // "From the 3DV 2022 paper" tells a reader where the figure comes from; "arXiv:2106.04387" does not.
    const credits = ["index.html", "research/index.html"].flatMap((page) =>
      readPage(page)
        .querySelectorAll("figcaption, .figure-source")
        .map((credit) => `${page}: ${credit.text.trim()}`),
    );
    assert.ok(credits.length > 0);
    assert.deepEqual(
      credits.filter((credit) => /arXiv:\d/.test(credit)),
      [],
    );
  });
});

describe("wording", () => {
  test("no page narrates its own sections", () => {
    // Visitors come for the work; sentences such as "this site gathers…" or "a page for each" spend their attention.
    const offenders = listPages().filter((page) => {
      const document = readPage(page);
      const summary = document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
      return /\bthis site\b|\ba page for each\b/i.test(`${textOf(document)} ${summary}`);
    });
    assert.deepEqual(offenders, []);
  });
});
