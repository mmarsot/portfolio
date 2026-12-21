/**
 * Part 2's map section: the reader is pointed to UMAP and to an article on how such maps mislead,
 * and the viewer's two scores explain themselves with a "?" beside them instead of a paragraph.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { POST_2 } from "../tools/blog-figures/build.mjs";
import { readPage } from "./site-files.mjs";

const document = readPage(`${POST_2}/index.html`);
const section = document.querySelector("#feature-space");
const references = document.querySelectorAll("#references a").map((link) => link.getAttribute("href"));

describe("part 2's map section helps a reader read the map", () => {
  test("its opening links UMAP and the article on reading such maps, both in the references", () => {
    // Before the map, the reader can open the projection's paper and the article on how these
    // maps can fool us; both are also listed under References.
    const opening = section.querySelector("p");
    for (const href of ["https://arxiv.org/abs/1802.03426", "https://distill.pub/2016/misread-tsne/"]) {
      assert.ok(opening.querySelector(`a[href="${href}"]`), `${href} in the section's first paragraph`);
      assert.ok(references.includes(href), `${href} under References`);
    }
  });

  test("the neighbour vote and the silhouette each have a '?' with their meaning in the controls", () => {
    // Next to the scores they read, a reader can open what each score means, from the keyboard too.
    const knobs = section.querySelector("#lv-knobs");
    for (const word of ["neighbour vote", "silhouette"]) {
      const mark = knobs.querySelector(`.term-mark[aria-label="What is ${word}?"]`);
      assert.ok(mark, `a mark for ${word}`);
      const note = document.getElementById(mark.getAttribute("aria-describedby"));
      assert.match(note.text, new RegExp(word, "i"));
    }
  });
});
