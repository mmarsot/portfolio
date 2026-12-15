/**
 * Link checks: every page's internal links and assets must work once the site
 * is served from https://mmarsot.github.io/portfolio/, not only from a local root.
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { isExternal, listPages, listReferences, readPage, resolveToFile, siteRoot } from "./site-files.mjs";

/** Internal references of every page, split into path and fragment. */
const internalReferences = listPages().flatMap((page) =>
  listReferences(readPage(page))
    .filter(({ url }) => !isExternal(url))
    .map(({ tag, attribute, url }) => {
      const [withoutFragment, fragment = ""] = url.split("#");
      return { page, tag, attribute, url, path: withoutFragment.split("?")[0], fragment };
    }),
);

describe("internal links", () => {
  test("the site has pages and internal links to check", () => {
    // Guards the other tests below from passing on an empty or mis-located site.
    assert.ok(internalReferences.length > 0, `no internal links found under ${siteRoot}`);
  });

  test("no link or asset starts at the domain root", () => {
    // The site lives under /portfolio/, so "/assets/x.css" would load from
    // mmarsot.github.io/assets/ and break once deployed, even if it works locally.
    const rootRelative = internalReferences.filter(({ url }) => url.startsWith("/"));
    assert.deepEqual(rootRelative, [], "use relative paths such as ../../assets/...");
  });

  test("every internal link and asset points to a file in the site", () => {
    // A visitor following any link, or a page loading any asset, finds it.
    const broken = internalReferences
      .map((reference) => ({ ...reference, target: resolveToFile(reference.page, reference.path) }))
      .filter(({ target }) => target === null || !existsSync(path.join(siteRoot, target)));
    assert.deepEqual(broken, []);
  });

  test("every in-page anchor names an element on its target page", () => {
    // A link such as "../../#projects" lands on the right section, not the top of the page.
    const missing = internalReferences
      .filter(({ fragment }) => fragment !== "")
      .filter(({ page, path: target, fragment }) => {
        const targetPage = resolveToFile(page, target);
        if (targetPage === null || !targetPage.endsWith(".html")) return true;
        if (!existsSync(path.join(siteRoot, targetPage))) return true;
        return readPage(targetPage).getElementById(fragment) === null;
      });
    assert.deepEqual(missing, []);
  });
});
