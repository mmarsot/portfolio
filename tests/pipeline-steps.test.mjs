/**
 * Part 1's data section: the embedded explorer leads, and one note per step
 * explains why that step is needed. These checks cover the notes and words of the published post.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { parse } from "node-html-parser";
import { POST } from "../tools/blog-figures/build.mjs";
import { viewerMarkup } from "../site/assets/js/pipeline-markup.js";
import { readPage, siteRoot } from "./site-files.mjs";

const document = readPage(`${POST}/index.html`);
const section = document.getElementById("processing");
const notes = section.querySelectorAll(".step-note");
const viewer = readFileSync(path.join(siteRoot, "assets/js/pointcloud-explorer/viewer.js"), "utf8");
/** The post's own wording of a viewer glossary word, until the viewer's next rebuild takes it. */
const REWORDED = {
  normal: "the vector orthogonal to the surface at a point: which way that bit of surface faces.",
};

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

  test("every note is a bar the reader can open, even without JavaScript", () => {
    // All the steps stay listed below the explorer, each behind a bar named after its step that
    // the browser opens on its own: the explorer needs JavaScript, its notes do not.
    assert.ok(notes.length > 0);
    for (const note of notes) {
      assert.equal(note.tagName, "DETAILS");
      assert.equal(note.getAttribute("hidden"), undefined);
      assert.ok(note.querySelector(":scope > summary > h3"), "the bar carries the step's heading");
    }
  });

  test("every step has a one-sentence caption that fits under the view", () => {
    // The caption under the 3D view explains the step on screen without scrolling. It must read
    // at a glance while Play moves on, and stay within the two lines the strip keeps on a wide
    // screen, so the controls below it do not jump between steps.
    for (const note of notes) {
      const brief = note.getAttribute("data-brief") ?? "";
      const heading = note.querySelector("h3").text;
      assert.ok(brief.length > 40, `${heading} has a caption`);
      assert.ok(brief.length <= 140, `${heading}'s caption fits two lines (${brief.length} characters)`);
      assert.match(brief, /\.$/, `${heading}'s caption is a finished sentence`);
    }
  });

  test("every glossary word is explained where it appears in the post", () => {
    // The explorer's glossary is not shown as a list: each of its words carries a "?" mark in the
    // text, whose hover or focus shows the same definition, also to screen readers. A word the
    // post rewords (listed in the explorer's README until the viewer's next rebuild) shows the
    // post's wording, in every one of its marks.
    const glossary = new Function(`return ${viewer.match(/Wh=(\[\[.*?\]\]);/)[1]}`)();
    const page = readPage(`${POST}/index.html`);
    for (const [word, written] of glossary) {
      const meaning = REWORDED[word] ?? written;
      for (const anyMark of page.querySelectorAll(`.term-mark[aria-label="What is ${word}?"]`)) {
        const shown = page.getElementById(anyMark.getAttribute("aria-describedby"));
        assert.equal(shown.text.replace(/\s+/g, " "), `${word}: ${meaning}`, `every ${word} mark agrees`);
      }
      const mark = page.querySelector(`.term-mark[aria-label="What is ${word}?"]`);
      assert.ok(mark, word);
      const definition = page.getElementById(mark.getAttribute("aria-describedby"));
      assert.equal(definition.parentNode, mark.parentNode, word);
      assert.equal(definition.text.replace(/\s+/g, " "), `${word}: ${meaning}`);
    }
  });

  test("the explorer's settings start folded on the view, so the view alone is centred", () => {
    // The reader meets the 3D view and the steps first: the knobs sit behind one closed
    // settings button on the view itself, a gear named "Settings" for screen readers, not in a
    // column that pushes the view off centre, and the notes that name a knob send the reader to
    // the gear.
    const explorer = parse(viewerMarkup);
    const layout = explorer.querySelector(".layout");
    assert.deepEqual(
      layout.childNodes.filter((node) => node.nodeType === 1).map((node) => node.classList.value.join(" ")),
      ["view-column"],
    );
    const panel = layout.querySelector(".view-column > details.knobs-panel");
    assert.ok(panel, "the settings are a fold on the view");
    assert.equal(panel.getAttribute("open"), undefined, "closed at first");
    const summary = panel.querySelector(":scope > summary");
    assert.equal(summary.getAttribute("aria-label"), "Settings");
    assert.equal(summary.text.trim(), "", "a gear, not a word");
    assert.ok(summary.querySelector("svg[aria-hidden='true']"), "the gear is drawn");
    assert.ok(panel.querySelector("#knobs #bundle"), "the object menu is in it");
    const pointers = notes.filter((note) => /untick|pick one/.test(note.text));
    assert.ok(pointers.length >= 2, "some notes send the reader to a knob");
    for (const note of pointers) assert.match(note.text, /settings gear/, note.querySelector("h3").text);
  });
});
