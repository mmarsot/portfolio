/**
 * Site menu and contact checks: from any page a visitor reaches the home page
 * and the Research, Blog and Projects pages, finds the public profiles, and
 * never meets an email address (contact goes through LinkedIn).
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { listPages, readPage, resolveToFile } from "./site-files.mjs";

const pages = listPages();
const sections = {
  Research: "research/index.html",
  Blog: "blog/index.html",
  Projects: "projects/index.html",
};

/**
 * Where each link of one part of a page leads, as site files.
 * @param {string} page - page path relative to the site root.
 * @param {import("node-html-parser").HTMLElement | null} element - the part of the page.
 * @returns {Set<string | null>} the linked files.
 */
function targets(page, element) {
  const links = element?.querySelectorAll("a[href]") ?? [];
  return new Set(links.map((link) => resolveToFile(page, link.getAttribute("href").split("#")[0])));
}

describe("site menu", () => {
  test("every page's menu reaches Research, Blog and Projects", () => {
    // A visitor who lands anywhere, even deep in a project, can move to any section.
    const missing = pages.flatMap((page) => {
      const menu = targets(page, readPage(page).querySelector('.site-header nav[aria-label="Main"]'));
      return Object.entries(sections)
        .filter(([, file]) => !menu.has(file))
        .map(([label]) => `${page}: ${label}`);
    });
    assert.deepEqual(missing, []);
  });

  test("every page's site name leads to the home page", () => {
    // The name at the top left is the way back to the introduction.
    const lost = pages.filter(
      (page) => !targets(page, readPage(page).querySelector(".site-header")).has("index.html"),
    );
    assert.deepEqual(lost, []);
  });

  test("the menu marks the page the visitor is on", () => {
    // Research, Blog and Projects highlight themselves, so a visitor knows where they are.
    for (const [label, file] of Object.entries(sections)) {
      const current = readPage(file).querySelector('.site-nav [aria-current="page"]');
      assert.equal(current?.text.trim(), label, file);
    }
  });
});

describe("profiles and contact", () => {
  test("the home page links to GitHub, Google Scholar and LinkedIn", () => {
    // The introduction leads to the public profiles.
    const hrefs = readPage("index.html")
      .querySelectorAll("main a[href]")
      .map((link) => link.getAttribute("href"));
    assert.ok(hrefs.includes("https://github.com/mmarsot"));
    assert.ok(hrefs.includes("https://scholar.google.com/citations?user=PIYIsuUAAAAJ"));
    assert.ok(hrefs.some((href) => href.startsWith("https://www.linkedin.com/in/")));
  });

  test("no page shows an email address or a mailto link", () => {
    // Contact goes through LinkedIn: the site never publishes an address for spammers to collect.
    const email = /[\w.%+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/i;
    const offenders = pages.filter((page) => {
      const document = readPage(page);
      const mailto = document
        .querySelectorAll("a[href]")
        .some((link) => /^mailto:/i.test(link.getAttribute("href")));
      return mailto || email.test(document.structuredText);
    });
    assert.deepEqual(offenders, []);
  });
});
