/**
 * Part 1's data section: the embedded explorer leads, and one note per step
 * explains why that step is needed. assets/js/pipeline-steps.js shows the note
 * and the controls of the step on screen; these checks cover what the published files promise.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { POST } from "../tools/blog-figures/build.mjs";
import { parse } from "node-html-parser";
import { readPage, siteRoot } from "./site-files.mjs";

const document = readPage(`${POST}/index.html`);
const section = document.getElementById("processing");
const notes = section.querySelectorAll(".step-note");
const viewer = readFileSync(path.join(siteRoot, "assets/js/pointcloud-explorer/viewer.js"), "utf8");
const stepScript = readFileSync(path.join(siteRoot, "assets/js/pipeline-steps.js"), "utf8");
const stylesheet = readFileSync(path.join(siteRoot, "assets/css/pipeline.css"), "utf8");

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
    const markup = parse(stepScript.match(/const viewerMarkup = `([\s\S]*?)`;/)[1]);
    assert.equal(markup.getElementById("glossary").hasAttribute("hidden"), true);
  });

  test("the step labels split data preparation from the network's own steps", () => {
    // The colours of the step row tell a reader which steps prepare the data (Raw scan to Voxels)
    // and which happen inside the network (Ordering, Pooling); each label sits over its first step.
    const markup = parse(stepScript.match(/const viewerMarkup = `([\s\S]*?)`;/)[1]);
    const from = (selector) => Number(markup.querySelector(selector).getAttribute("data-from"));
    assert.equal(markup.querySelector(".step-group-data").textContent, "Data");
    assert.equal(markup.querySelector(".step-group-model").textContent, "Model");
    assert.equal(viewerSteps[from(".step-group-data") - 1], "Raw scan");
    assert.equal(viewerSteps[from(".step-group-model") - 1], "Ordering");
    assert.match(stylesheet, new RegExp(`\\.steps button:nth-child\\(n \\+ ${from(".step-group-model")}\\)`));
  });

  test("each control shows only on the step it changes", () => {
    // A reader sees the pooling level only at pooling, the voxel size only at voxels, and so on;
    // controls that change no step of interest stay hidden.
    const markup = parse(stepScript.match(/const viewerMarkup = `([\s\S]*?)`;/)[1]);
    const shownOn = (id) => {
      const steps = markup.getElementById(id).closest("fieldset").getAttribute("data-steps");
      return steps
        .split(" ")
        .filter(Boolean)
        .map((n) => viewerSteps[Number(n) - 1]);
    };
    assert.deepEqual(shownOn("upright"), ["Turn upright"]);
    // Turn upright is a single checkbox; the viewer's own menu behind it stays hidden.
    assert.deepEqual(shownOn("upright-box"), ["Turn upright"]);
    assert.equal(markup.getElementById("upright-box").getAttribute("type"), "checkbox");
    assert.equal(markup.getElementById("upright").hasAttribute("hidden"), true);
    assert.deepEqual(shownOn("stretch"), ["Random stretch"]);
    assert.deepEqual(shownOn("voxel"), ["Voxels"]);
    assert.deepEqual(shownOn("path"), ["Ordering"]);
    assert.deepEqual(shownOn("level"), ["Pooling"]);
    for (const id of ["colour", "ghost", "heat"]) assert.deepEqual(shownOn(id), [], id);
    // The object is chosen in the first control of the column, shown on every step.
    const objectChoice = markup.getElementById("bundle").closest("fieldset");
    assert.equal(objectChoice, markup.querySelector("#knobs fieldset"));
    assert.equal(objectChoice.hasAttribute("data-steps"), false);
    assert.equal(markup.getElementById("file").closest("fieldset"), objectChoice);
    // The step row is the one way to change step; the viewer's own step slider stays hidden.
    assert.equal(markup.getElementById("step").hasAttribute("hidden"), true);
    // The step note under the explorer explains the step, so the viewer's own short text stays
    // hidden and nothing sits between the view and the note; the colour legend sits on the view.
    assert.equal(markup.getElementById("text").hasAttribute("hidden"), true);
    assert.ok(markup.getElementById("legend").closest("#view"), "the legend is on the view");
  });

  test("the step script loads the viewer and builds every control it fills", () => {
    // The viewer finds its controls by id; a missing one would stop the explorer from starting.
    const filled = new Set([...viewer.matchAll(/Rt\("([a-z-]+)"\)/g)].map((match) => match[1]));
    const built = new Set([...stepScript.matchAll(/id="([a-z-]+)"/g)].map((match) => match[1]));
    assert.ok(filled.size > 10, "the viewer's id lookups are found");
    assert.deepEqual(
      [...filled].filter((id) => !built.has(id)),
      [],
    );
    assert.equal(
      section.querySelector("#pipeline").getAttribute("data-viewer"),
      "../../assets/js/pointcloud-explorer/viewer.js",
    );
  });
});
