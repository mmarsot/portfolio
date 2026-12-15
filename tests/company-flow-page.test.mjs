/**
 * Workflow player page checks: visitors reach the player from the Insusty
 * page, see a note instead of dead controls without JavaScript, and the page
 * loads nothing but files of this site: the replay calls no AI model.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { isExternal, listReferences, readPage, resolveToFile, siteRoot } from "./site-files.mjs";

const pagePath = "projects/insusty-privacy-coach/company-flow/index.html";
const bundleFile = "assets/data/company-flow/bundle.json";

describe("workflow player page", () => {
  const page = readPage(pagePath);

  test("the Insusty project page links to the player", () => {
    // Visitors reach the player from the project it demonstrates.
    const links = listReferences(readPage("projects/insusty-privacy-coach/index.html"))
      .filter(({ tag }) => tag === "a")
      .map(({ url }) => resolveToFile("projects/insusty-privacy-coach/index.html", url.split("#")[0]));
    assert.ok(links.includes(pagePath));
  });

  test("without JavaScript the player stays hidden and a note says why", () => {
    // A visitor with scripts off sees an explanation, not controls that do nothing.
    const player = page.getElementById("player");
    assert.ok(player.querySelector("[data-player]")?.hasAttribute("hidden"));
    const note = player.querySelector("[data-no-script]");
    assert.ok(note && !note.hasAttribute("hidden"));
  });

  test("the page loads only files of this site, its recorded runs included", () => {
    // The replay calls no model and sends nothing: everything the page loads,
    // down to each module a script imports, is a file served from the site.
    const loaded = listReferences(page)
      .filter(({ tag, attribute }) => !(tag === "a" && attribute === "href"))
      .map(({ url }) => resolveToFile(pagePath, url));
    const queue = loaded.filter((file) => file.endsWith(".js"));
    const scripts = new Set(queue);
    while (queue.length) {
      const script = queue.shift();
      const text = readFileSync(path.join(siteRoot, script), "utf8");
      for (const [, url] of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)["'`]([^"'`]+)["'`]/g)) {
        assert.ok(!isExternal(url), `${script} imports ${url}`);
        const file = resolveToFile(script, url);
        loaded.push(file);
        if (file.endsWith(".js") && !scripts.has(file)) {
          scripts.add(file);
          queue.push(file);
        }
      }
    }
    const networkApi = /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|Worker)\b/;
    const talking = [...scripts].filter((file) =>
      networkApi.test(readFileSync(path.join(siteRoot, file), "utf8")),
    );
    assert.deepEqual(talking, [], "no script of the page opens a connection");
    assert.ok(loaded.includes(bundleFile), "the recorded runs are a file of the site");
    const missing = loaded.filter((file) => file === null || !existsSync(path.join(siteRoot, file)));
    assert.deepEqual(missing, []);
  });
});
