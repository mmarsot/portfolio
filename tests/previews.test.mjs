/**
 * Link previews: a page shared on LinkedIn or in a chat shows its own title,
 * summary and the site's share picture. Preview services need absolute URLs,
 * so og:url and og:image are the one place the site names its address; they
 * must point inside https://mmarsot.github.io/portfolio/ and match the page.
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { listPages, readPage, siteRoot } from "./site-files.mjs";

/** Where GitHub Pages publishes the site. */
const siteAddress = "https://mmarsot.github.io/portfolio/";

/**
 * The content of one of a page's meta tags.
 * @param {import("node-html-parser").HTMLElement} document - a parsed page.
 * @param {string} selector - the meta tag, e.g. 'meta[property="og:url"]'.
 * @returns {string} its content, or "" when the tag is missing.
 */
const meta = (document, selector) => document.querySelector(selector)?.getAttribute("content")?.trim() ?? "";

describe("link previews", () => {
  test("every page previews with its own title and summary", () => {
    // A shared link shows the page's title and description, not an empty card or another page's.
    for (const page of listPages()) {
      const document = readPage(page);
      const title = document.querySelector("title")?.text.trim();
      assert.equal(meta(document, 'meta[property="og:title"]'), title, `${page} og:title`);
      assert.equal(
        meta(document, 'meta[property="og:description"]'),
        meta(document, 'meta[name="description"]').replace(/\s+/g, " "),
        `${page} og:description`,
      );
      assert.equal(
        meta(document, 'meta[name="twitter:card"]'),
        "summary_large_image",
        `${page} large picture`,
      );
    }
  });

  test("every page's preview address is the page itself, under the published site", () => {
    // The preview links back to the page that was shared, on the real site.
    for (const page of listPages()) {
      const expected = siteAddress + page.replace(/index\.html$/, "");
      assert.equal(meta(readPage(page), 'meta[property="og:url"]'), expected, page);
    }
  });

  test("every page's preview picture is a picture the site publishes", () => {
    // The picture a preview shows is served by the site, so it never breaks or loads from elsewhere.
    for (const page of listPages()) {
      const image = meta(readPage(page), 'meta[property="og:image"]');
      assert.ok(image.startsWith(siteAddress), `${page}: ${image}`);
      assert.ok(existsSync(path.join(siteRoot, image.slice(siteAddress.length))), `${page}: ${image} exists`);
      assert.ok(meta(readPage(page), 'meta[property="og:image:alt"]'), `${page}: the picture is described`);
    }
  });
});
