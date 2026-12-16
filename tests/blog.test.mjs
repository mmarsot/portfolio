/**
 * Blog page checks: posts are listed as cards, and a post that is still being
 * written is shown without a link, so a visitor never opens an empty page.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { listPages, readPage, resolveToFile } from "./site-files.mjs";

const page = readPage("blog/index.html");

describe("blog page", () => {
  test("the in-progress post card is not a link", () => {
    // A post that is not written yet has no page, so its card leads nowhere.
    const cards = page.querySelectorAll(".post-in-progress");
    assert.ok(cards.length > 0, "the blog shows the post in progress");
    for (const card of cards) {
      assert.equal(card.querySelectorAll("a").length, 0);
      assert.equal(card.closest("a"), null);
    }
  });

  test("every published post card opens a page of the blog", () => {
    // Each finished post has its own page under blog/, reached from its card.
    const posts = page.querySelectorAll(".post-card:not(.post-in-progress)");
    // A post's own pages (such as its explorer) sit below its folder and are reached from the post.
    const postPages = new Set(listPages().filter((file) => /^blog\/[^/]+\/index\.html$/.test(file)));
    const targets = posts.map((post) =>
      resolveToFile("blog/index.html", post.querySelector("a")?.getAttribute("href") ?? ""),
    );
    assert.deepEqual(targets.sort(), [...postPages].sort(), "one card linking to each post page");
  });
});
