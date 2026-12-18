/**
 * Part 1's data section: the embedded explorer leads, and one note per step
 * explains why that step is needed. These checks cover the notes and words of the published post.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { POST } from "../tools/blog-figures/build.mjs";
import { readPage, siteRoot } from "./site-files.mjs";

const document = readPage(`${POST}/index.html`);
const section = document.getElementById("processing");
const notes = section.querySelectorAll(".step-note");
const viewer = readFileSync(path.join(siteRoot, "assets/js/pointcloud-explorer/viewer.js"), "utf8");

/** The step names the explorer shows on its step buttons, in order. */
const viewerSteps = [...viewer.matchAll(/\{id:"[a-z_]+",name:"([^"]+)"/g)].map((match) => match[1]);

describe("part 1 data section", () => {
  test("every explorer step has its note, in the explorer's order", () => {
    // Picking step n in the explorer shows the note headed "n. <that step's name>".
    assert.equal(viewerSteps.length, 9, "the explorer has nine steps");
    const headings = notes.map((note) => note.querySelector("h3").text.trim());
    assert.deepEqual(
      headings.map((heading) => heading.split(":")[0]),
      viewerSteps.map((name, index) => `${index + 1}. ${name}`),
    );
  });

  test("without JavaScript every note stays readable", () => {
    // The explorer needs JavaScript; its notes do not: none is hidden in the page itself.
    assert.ok(notes.length > 0);
    assert.ok(notes.every((note) => note.getAttribute("hidden") === undefined));
  });

  test("every glossary word is explained where it appears in the post", () => {
    // The explorer's glossary is not shown as a list: each of its words carries a "?" mark in the
    // text, whose hover or focus shows the same definition, also to screen readers.
    const glossary = new Function(`return ${viewer.match(/Wh=(\[\[.*?\]\]);/)[1]}`)();
    const page = readPage(`${POST}/index.html`);
    for (const [word, meaning] of glossary) {
      const mark = page.querySelector(`.term-mark[aria-label="What is ${word}?"]`);
      assert.ok(mark, word);
      const definition = page.getElementById(mark.getAttribute("aria-describedby"));
      assert.equal(definition.parentNode, mark.parentNode, word);
      assert.equal(definition.text.replace(/\s+/g, " "), `${word}: ${meaning}`);
    }
  });
});
