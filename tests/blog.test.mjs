/**
 * Blog page checks: posts are listed as cards, a post that is still being
 * written is shown without a link, so a visitor never opens an empty page, and
 * every post links the papers it cites.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { listPages, readPage, resolveToFile } from "./site-files.mjs";

const page = readPage("blog/index.html");
const postFiles = listPages().filter((file) => /^blog\/[^/]+\/index\.html$/.test(file));

describe("blog page", () => {
  test("an in-progress post card is not a link", () => {
    // A post that is not written yet has no page, so its card leads nowhere. The blog need not
    // show one: a finished series has no post in progress.
    for (const card of page.querySelectorAll(".post-in-progress")) {
      assert.equal(card.querySelectorAll("a").length, 0);
      assert.equal(card.closest("a"), null);
    }
  });

  test("every published post card opens a page of the blog", () => {
    // Each finished post has its own page under blog/, reached from its card.
    const posts = page.querySelectorAll(".post-card:not(.post-in-progress)");
    // A post's own pages (such as its explorer) sit below its folder and are reached from the post.
    const postPages = new Set(postFiles);
    const targets = posts.map((post) =>
      resolveToFile("blog/index.html", post.querySelector("a")?.getAttribute("href") ?? ""),
    );
    assert.deepEqual(targets.sort(), [...postPages].sort(), "one card linking to each post page");
  });

  test("every post sits in the group its card names, and every group has a title and posts", () => {
    // A reader finds related posts together under one title. A card filed under the wrong section,
    // or a group left empty, would break that.
    for (const card of page.querySelectorAll(".post-card")) {
      const group = card.closest("section.post-group");
      const name = card.querySelector("h3").text.trim();
      assert.equal(card.getAttribute("data-group"), group?.getAttribute("id"), name);
    }
    for (const group of page.querySelectorAll("section.post-group")) {
      assert.ok(group.querySelector("h2")?.text.trim(), "the group has a title");
      assert.ok(group.querySelector(".post-card"), `${group.id} holds a post`);
    }
  });

  test("the point-cloud series stays together in the interpretability group, as three parts", () => {
    // A reader of one part finds the others beside it, and no card offers an archived part.
    const parts = page
      .querySelectorAll(".post-card h3 a")
      .filter((link) => link.getAttribute("href").startsWith("point-cloud-classifier-part-"));
    assert.equal(parts.length, 3);
    for (const link of parts) assert.equal(link.closest("section").id, "interpretability");
  });

  test("the quantization post sits in the interpretability group", () => {
    // Its cuts come from looking inside the series' classifier, so a reader finds it with the series.
    const link = page.querySelector(".post-card h3 a[href='model-quantization/']");
    assert.equal(link?.closest("section").id, "interpretability");
  });

  test("every post ends with a References list, and each paper is also linked where the text cites it", () => {
    // A reader can open every cited paper in one click, both from the sentence that cites it and
    // from the list at the end of the post.
    assert.ok(postFiles.length > 0, "the blog has a post");
    for (const file of postFiles) {
      const post = readPage(file);
      const section = post.querySelector("main > section:last-of-type");
      assert.equal(section?.querySelector("h2")?.text.trim(), "References", `${file} ends with References`);
      const cited = section.querySelectorAll(".references li").map((entry) => entry.querySelector("a[href]"));
      assert.ok(cited.length > 0 && cited.every(Boolean), `${file}: every reference links its paper`);
      const inText = new Set(
        post
          .querySelectorAll("main > section:not(:last-of-type) a[href]")
          .map((link) => link.getAttribute("href")),
      );
      for (const link of cited) {
        assert.ok(
          inText.has(link.getAttribute("href")),
          `${file}: ${link.text.trim()} is linked in the text`,
        );
      }
    }
  });
});
