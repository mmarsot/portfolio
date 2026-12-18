/**
 * Threat Lab page checks: the page is marked as a draft and kept off the
 * main pages, it loads only files of this site, shows a note instead of dead
 * controls without JavaScript, and keeps the visitor's history only in their
 * own browser, under the lab's own database, until they clear it.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { IDBFactory } from "fake-indexeddb";
import { isExternal, listReferences, readPage, resolveToFile, siteRoot } from "./site-files.mjs";
import { historyDatabase, openHistory } from "../site/assets/js/threat-lab/history.js";
import { renderHistory } from "../site/assets/js/threat-lab/lab-view.js";

const pagePath = "projects/insusty-privacy-coach/threat-lab/index.html";
const page = readPage(pagePath);
const labScripts = ["lab.js", "ladder.js", "outcome.js", "history.js", "lab-view.js"].map((file) =>
  readFileSync(path.join(siteRoot, "assets/js/threat-lab", file), "utf8"),
);

/** The site files a page links to. */
const linkedFiles = (file) =>
  listReferences(readPage(file))
    .filter(({ tag }) => tag === "a")
    .map(({ url }) => resolveToFile(file, url.split("#")[0]));

describe("Threat Lab page", () => {
  test("the page is marked as a draft and reached only from the workflow player", () => {
    // A teaser is not announced on the home or Projects pages; the player whose runs it replays links to it.
    assert.match(page.querySelector(".hero .badge-wip")?.text ?? "", /Draft/);
    assert.ok(linkedFiles("projects/insusty-privacy-coach/company-flow/index.html").includes(pagePath));
    for (const mainPage of ["index.html", "projects/index.html", "projects/insusty-privacy-coach/index.html"])
      assert.ok(!linkedFiles(mainPage).includes(pagePath), mainPage);
  });

  test("the page loads only files of this site, and its policy refuses anything else", () => {
    // Nothing comes from another origin: every referenced file is the site's, and the browser is told so.
    const loaded = listReferences(page)
      .filter(({ tag, attribute }) => !(tag === "a" && attribute === "href"))
      .map(({ url }) => {
        assert.ok(!isExternal(url), `${url} is external`);
        return resolveToFile(pagePath, url);
      });
    assert.deepEqual(
      loaded.filter((file) => file === null || !existsSync(path.join(siteRoot, file))),
      [],
    );
    const policy = page.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute("content");
    assert.equal(policy, "default-src 'self'");
  });

  test("the lab has no form, cookie or other storage than its own history", () => {
    // No data leaves the page, and nothing but the history the page describes is kept.
    assert.equal(page.querySelectorAll("form").length, 0);
    for (const script of labScripts)
      assert.doesNotMatch(script, /document\.cookie|localStorage|sessionStorage/);
  });

  test("without JavaScript the lab stays hidden and a note says why", () => {
    // A visitor with scripts off sees an explanation, not controls that do nothing.
    const lab = page.getElementById("lab");
    assert.ok(lab.querySelector("[data-lab]")?.hasAttribute("hidden"));
    assert.ok(!lab.querySelector("[data-no-script]")?.hasAttribute("hidden"));
  });

  test("the page names the database the history is kept in", () => {
    // A visitor can find, and delete, exactly what the lab keeps in their browser.
    assert.ok(page.querySelector(".lab-history")?.text.includes(historyDatabase));
    assert.ok(page.querySelector("[data-lab-clear]"), "there is a Clear button");
  });
});

describe("Threat Lab history", () => {
  const entry = (path, at) => ({
    at,
    mission: "The real task",
    level: 3,
    guards: ["L0"],
    path,
    result: "ok.",
  });

  test("replays are kept under the lab's own database, newest first, until cleared", async () => {
    // The history survives a reload, stays apart from other pages' data, and Clear empties it.
    const indexedDB = new IDBFactory();
    const history = await openHistory(indexedDB);
    await history.add(entry("first", 1));
    await history.add(entry("second", 2));
    const reopened = await openHistory(indexedDB);
    assert.deepEqual(
      (await reopened.list()).map(({ path }) => path),
      ["second", "first"],
    );
    assert.deepEqual(
      (await indexedDB.databases()).map(({ name }) => name),
      [historyDatabase],
    );
    await reopened.clear();
    assert.deepEqual(await (await openHistory(indexedDB)).list(), []);
  });

  test("the history list shows each replay as text and says when it is empty", () => {
    // Whatever was stored is shown, never run as markup.
    assert.match(renderHistory([]), /No replays yet/);
    const html = renderHistory([entry("<img src=x>", 0)]);
    assert.ok(!html.includes("<img"));
    assert.match(html, /level 3/);
  });
});
