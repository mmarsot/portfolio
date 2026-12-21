/**
 * The reading layout of the reworked posts, parts 1 and 2 of the point-cloud series: each opens
 * with its picture, keeps section titles free of template numbering and middle-dot labels, and
 * sets its short notes in the margin on wide screens (`site/assets/css/post-reading.css`).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { readPage, siteRoot } from "./site-files.mjs";

const reworked = [1, 2].map((part) => `blog/point-cloud-classifier-part-${part}/index.html`);
const others = [3, 4, 5, 6, 7].map((part) => `blog/point-cloud-classifier-part-${part}/index.html`);
/** The most a margin note may hold: past this, the narrow margin column gets taller than its text. */
const MARGIN_NOTE_CHARACTERS = 700;

describe("the reworked posts' reading layout", () => {
  test("only the reworked posts take the reading layout", () => {
    // Parts 1 and 2 read with short lines and margin notes; the other parts keep their look until
    // they are reworked too.
    for (const page of reworked) {
      const document = readPage(page);
      assert.ok(document.querySelector("main.reading"), page);
      assert.ok(document.querySelector("link[href$='assets/css/post-reading.css']"), page);
    }
    for (const page of others) {
      assert.equal(readPage(page).querySelector("link[href$='assets/css/post-reading.css']"), null, page);
    }
  });

  test("each reworked post opens with its picture", () => {
    // Part 1 shows a point cloud becoming a class name inside its opening, as a chair to turn;
    // part 2's first section after the opening is the live map, ahead of the text that explains it.
    const partOne = readPage(reworked[0]);
    assert.ok(partOne.querySelector(".hero figure.opening-figure > pc-view"));
    const title = partOne.querySelector(".hero > h1");
    assert.ok(
      title.nextElementSibling.classList.contains("opening-figure"),
      "the figure comes before the text",
    );
    // Part 2 opens the same way: under its title, before any text, one picture of what it looks at.
    const partTwoTitle = readPage(reworked[1]).querySelector(".hero > h1");
    assert.ok(
      partTwoTitle.nextElementSibling.querySelector("img[src$='opening-map.svg']"),
      "part 2 opens on its map",
    );
    const partTwo = readPage(reworked[1]);
    const first = partTwo.querySelector("main > .hero").nextElementSibling;
    const children = first.childNodes.filter((node) => node.tagName);
    const map = children.findIndex((node) => node.id === "lv-root");
    assert.ok(map > 0 && map <= 3, "the map comes right after the section's title and how-to");
  });

  test("the series' name is the title and the part's own name stands apart below it", () => {
    // The title reads as one line, "Explaining a 3D point-cloud classifier"; the part's name sits
    // on its own line under it, and a screen reader still hears the whole title as one phrase.
    for (const [index, page] of reworked.entries()) {
      const title = readPage(page).querySelector(".hero > h1");
      const part = title.querySelector(".title-part");
      assert.match(part.text.trim(), new RegExp(`^Part ${index + 1}: \\S`), page);
      assert.equal(
        title.text.replace(part.text, "").replace(/\s+/g, " ").trim(),
        "Explaining a 3D point-cloud classifier,",
      );
    }
  });

  test("titles and labels carry no template numbering or middle-dot strings", () => {
    // Section titles say their point without "1 · " in front, the post's label reads as a phrase,
    // and no text sends the reader to a section by a number the titles no longer show.
    for (const page of reworked) {
      const document = readPage(page);
      for (const title of document.querySelectorAll("main h2")) {
        assert.doesNotMatch(title.text, /^\s*\d+\s*·/, `${page}: ${title.text.trim()}`);
      }
      assert.doesNotMatch(document.querySelector(".hero .badge")?.text ?? "", /·/, page);
      assert.doesNotMatch(document.querySelector("main").text, /\bsection [1-9]\b/i, page);
    }
  });

  test("margin notes are short text that fits the margin column", () => {
    // On wide screens a note or a "More" fold moves beside the text; each holds only a few
    // sentences of text, no figure or table, so the margin column never outgrows the text.
    const notes = reworked.flatMap((page) =>
      readPage(page)
        .querySelectorAll(".post > .note, .post > details.more")
        .map((note) => [page, note]),
    );
    assert.ok(notes.length > 0, "the reworked posts have margin notes");
    for (const [page, note] of notes) {
      const text = note.text.replace(/\s+/g, " ").trim();
      assert.ok(text.length <= MARGIN_NOTE_CHARACTERS, `${page}: ${text.slice(0, 60)}`);
      assert.equal(note.querySelector("figure, table, img, pc-view"), null, `${page}: ${text.slice(0, 60)}`);
    }
  });

  test('opening a "More" fold on a wide screen moves nothing below it', () => {
    // Each fold keeps all its detail in one body, which the wide layout floats as a card over the
    // text (out of the page's flow), so a reader who opens one does not see the section grow.
    for (const page of reworked) {
      for (const fold of readPage(page).querySelectorAll(".post > details.more")) {
        const parts = fold.childNodes.filter((node) => node.nodeType === 1);
        assert.deepEqual(
          parts.map((node) => node.tagName),
          ["SUMMARY", "DIV"],
          `${page}: ${fold.querySelector("summary").text}`,
        );
        assert.ok(parts[1].classList.contains("more-body"));
      }
    }
    const css = readFileSync(path.join(siteRoot, "assets/css/post-reading.css"), "utf8");
    const wide = css.slice(css.indexOf("@media (min-width: 64rem)"));
    assert.match(wide, /details\.more > \.more-body \{[^}]*position: absolute;/);
  });
});
