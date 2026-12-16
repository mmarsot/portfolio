/**
 * Project list checks: the Projects page is the way into every project page,
 * so a new page under projects/ must be listed there and must lead back to it.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { listPages, listReferences, readPage, resolveToFile } from "./site-files.mjs";

/** The page that lists every project. */
const listPage = "projects/index.html";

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

  test("the Projects page list links to every project page", () => {
    // A visitor can reach every project from the Projects page.
    const list = readPage(listPage).querySelector("#projects");
    assert.ok(list, "the Projects page has a #projects section");
    const listed = new Set(
      list.querySelectorAll("a").map((link) => resolveToFile(listPage, link.getAttribute("href") ?? "")),
    );
    const unlisted = projectPages.filter((page) => !listed.has(page));
    assert.deepEqual(unlisted, [], "add each project to the list in site/projects/index.html");
  });

  test("the Privacy Coach card links its open benchmark and its company workflow player", () => {
    // A visitor finds the project's public companions from the list, without opening the project first.
    const card = readPage(listPage)
      .querySelectorAll(".project-card")
      .find((item) => /Privacy Coach/.test(item.querySelector("h3")?.text));
    const status = card?.querySelectorAll(".project-status a").map((link) => link.getAttribute("href")) ?? [];
    assert.ok(status.includes("https://github.com/mmarsot/InsustyPrivacyCoachEvaluation"), "open benchmark");
    assert.ok(
      status.some(
        (href) => resolveToFile(listPage, href) === "projects/insusty-privacy-coach/company-flow/index.html",
      ),
      "company workflow player",
    );
  });

  test("every project page links back to the Projects page", () => {
    // A visitor who lands on a project page from a search can find the others.
    const deadEnds = projectPages.filter((page) => !linkedPages(page).has(listPage));
    assert.deepEqual(deadEnds, []);
  });
});
