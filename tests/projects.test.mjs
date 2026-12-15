/**
 * Project list checks: the home page is the way into every project page, so a
 * new page under projects/ must be listed there and must lead back home.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { listPages, listReferences, readPage, resolveToFile } from "./site-files.mjs";

/** Every project page: one index.html per folder under projects/. */
const projectPages = listPages().filter((page) => /^projects\/[^/]+\/index\.html$/.test(page));

/**
 * The pages a page links to, resolved to site files.
 * @param {string} page - page path relative to the site root.
 * @returns {Set<string>} linked files relative to the site root.
 */
function linkedPages(page) {
  return new Set(
    listReferences(readPage(page))
      .filter(({ tag, attribute }) => tag === "a" && attribute === "href")
      .map(({ url }) => resolveToFile(page, url.split("#")[0])),
  );
}

describe("project pages", () => {
  test("there is at least one project page", () => {
    // Guards the checks below from passing on an empty projects folder.
    assert.ok(projectPages.length > 0);
  });

  test("the home page project list links to every project page", () => {
    // A visitor can reach every project from the home page.
    const homeList = readPage("index.html").querySelector("#projects");
    assert.ok(homeList, "the home page has a #projects section");
    const listed = new Set(
      homeList
        .querySelectorAll("a")
        .map((link) => resolveToFile("index.html", link.getAttribute("href") ?? "")),
    );
    const unlisted = projectPages.filter((page) => !listed.has(page));
    assert.deepEqual(unlisted, [], "add each project to the list in site/index.html");
  });

  test("every project page links back to the home page", () => {
    // A visitor who lands on a project page from a search can find the others.
    const deadEnds = projectPages.filter((page) => !linkedPages(page).has("index.html"));
    assert.deepEqual(deadEnds, []);
  });
});
