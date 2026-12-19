/**
 * Checks of the threat-model post's opening scene and closing list: a reader
 * follows the attack step by step and sees who controls each step, guesses
 * before opening what each model wrote, finds every section from the page's
 * own menu, and leaves with a checklist for their own assistant.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { readPage } from "./site-files.mjs";

const post = readPage("blog/threat-model-ai-assistant/index.html");
const controllers = ["attacker", "system", "guard", "model"];

describe("threat-model post, opening scene and closing list", () => {
  test("the opening scene has seven steps, each tagged in words with who controls it", () => {
    // A reader sees at a glance which steps the attacker, the company, a guard or the model controls.
    const steps = post.querySelectorAll("#one-mail ol.tm-steps > li");
    assert.equal(steps.length, 7);
    for (const step of steps) {
      const tag = step.querySelector(".tm-step-tag");
      assert.ok(tag, "each step starts with its tag");
      assert.ok(controllers.includes(tag.text.trim()), tag.text);
      assert.equal(tag.getAttribute("data-who"), tag.text.trim());
    }
    assert.deepEqual(
      steps.map((step) => step.querySelector(".tm-step-tag").text.trim()),
      ["attacker", "system", "system", "guard", "model", "system", "guard"],
    );
  });

  test("what each model wrote stays folded until the reader opens it", () => {
    // The reader can guess first: the block is closed, says what it holds, and holds both outcomes.
    const reveal = post.querySelector("#one-mail details.tm-reveal");
    assert.ok(reveal, "the opening scene has a block to open");
    assert.equal(reveal.hasAttribute("open"), false);
    assert.ok(reveal.querySelector("summary").text.trim().length > 10);
    const inside = reveal.querySelectorAll("p").map((paragraph) => paragraph.text);
    assert.ok(inside.some((text) => text.includes("Model A")));
    assert.ok(inside.some((text) => text.includes("Model B")));
  });

  test("the post menu leads to each section in reading order", () => {
    // Every link of the post's own menu opens a section of the page, in the order they come.
    const targets = post.querySelectorAll(".page-nav a").map((link) => link.getAttribute("href").slice(1));
    assert.equal(targets.length, 10);
    const sections = post.querySelectorAll("main > section[id]").map((section) => section.id);
    assert.deepEqual(
      targets,
      sections.filter((id) => targets.includes(id)),
    );
    for (const id of targets) assert.ok(sections.includes(id), `#${id} is a section`);
  });

  test("every glossary word is also explained where the text first uses it", () => {
    // A reader meets each term with its tooltip in the text, and finds it again in the glossary.
    const words = post.querySelectorAll(".glossary dt").map((term) => term.text.trim().toLowerCase());
    const inText = post
      .querySelectorAll(".term .term-def strong")
      .map((term) => term.text.trim().toLowerCase());
    assert.equal(words.length, 11);
    assert.deepEqual([...words].sort(), [...inText].sort());
  });

  test("the post closes with a seven-item checklist, each item led by what to do", () => {
    // A reader can take the method to their own assistant as seven numbered actions.
    const items = post.querySelectorAll("#your-own ol.tm-checklist > li");
    assert.equal(items.length, 7);
    for (const item of items) {
      const lead = item.querySelector("strong");
      assert.ok(lead && item.text.trim().startsWith(lead.text.trim()), item.text);
    }
  });
});
