/**
 * Home page checks for "What I work on": the research themes read as a
 * trajectory from the PhD foundation to the current focus, every piece of
 * selected work says what kind of work it is, work still being written leads
 * nowhere, and no theme sends a visitor to a private repository.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { listPages, readPage } from "./site-files.mjs";

const home = readPage("index.html");
const themes = home.querySelectorAll("#work .theme-card");

/** Repositories whose code is private: a link to them is a dead end for a visitor. */
const privateRepositories = [
  /github\.com\/mmarsot\/ai-eval-workbench/i,
  /github\.com\/mmarsot\/InsustyPromptCoach/i,
];

describe("research themes on the home page", () => {
  test("the themes run from the PhD foundation to what I work on now", () => {
    // A visitor reads the trajectory in order: where the work started, then where it is now.
    const stages = themes.map((theme) => theme.querySelector(".theme-stage")?.text.trim() ?? "");
    assert.ok(stages.length >= 3, "the section shows the themes");
    assert.match(stages[0], /foundation/i);
    assert.match(stages[0], /PhD/);
    for (const stage of stages.slice(1)) assert.match(stage, /now/i);
  });

  test("the LLMs in production theme is one of the current themes", () => {
    // The newest theme groups the Privacy Coach and the evaluation workbench under one heading.
    const theme = themes.find((card) => /LLMs in production/i.test(card.querySelector("h3")?.text));
    assert.ok(theme, "the theme is shown");
    const work = theme.querySelectorAll(".work-list > li").map((item) => item.text);
    for (const name of [/Privacy Coach/, /evaluation workbench/i]) {
      assert.ok(
        work.some((text) => name.test(text)),
        `selected work lists ${name}`,
      );
    }
  });

  test("every theme explains its question and lists selected work, each tagged by kind", () => {
    // A visitor sees what the theme is about, then what to read, and whether it is a paper, a post or a project.
    for (const theme of themes) {
      const title = theme.querySelector("h3")?.text.trim();
      assert.ok(title, "each theme has a title");
      assert.ok(
        theme.querySelector(".theme-body > p:not(.theme-stage)")?.text.trim(),
        `${title}: explanation`,
      );
      const items = theme.querySelectorAll(".work-list > li:not(.work-to-come)");
      assert.ok(items.length > 0, `${title}: selected work`);
      for (const item of items) {
        assert.ok(
          item.querySelector(".work-kind")?.text.trim(),
          `${title}: "${item.text.trim()}" has a kind`,
        );
      }
    }
  });

  test("work still in progress is shown, marked as such, and is not a link", () => {
    // A post not written yet has no page, so the theme names it without leading to an empty page.
    const pending = home.querySelectorAll("#work .work-in-progress");
    assert.ok(pending.length > 0, "the post in progress is listed");
    for (const item of pending) {
      assert.equal(item.querySelectorAll("a").length, 0);
      assert.match(item.text, /in progress/i);
    }
  });
});

describe("private repositories", () => {
  test("no page links to a private repository", () => {
    // A visitor who follows a link must reach something they can open, not a GitHub 404.
    const offenders = listPages().flatMap((page) =>
      readPage(page)
        .querySelectorAll("a[href]")
        .map((link) => link.getAttribute("href"))
        .filter((href) => privateRepositories.some((pattern) => pattern.test(href)))
        .map((href) => `${page}: ${href}`),
    );
    assert.deepEqual(offenders, []);
  });
});
