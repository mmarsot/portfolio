/**
 * Home page checks for "What I work on": the research themes read as a
 * trajectory from the PhD foundation to what I work on now, each theme opens
 * with its own intro then lists its projects, every project says what kind of
 * work it is and what was done, every figure names its source, work still
 * being written leads nowhere, and no page sends a visitor to a private
 * repository.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { listPages, readPage } from "./site-files.mjs";

const home = readPage("index.html");
const themes = home.querySelectorAll("#work .theme");

/** Repositories whose code is private: a link to them is a dead end for a visitor. */
const privateRepositories = [
  /github\.com\/mmarsot\/ai-eval-workbench/i,
  /github\.com\/mmarsot\/InsustyPromptCoach/i,
];

/**
 * The project cards of one theme, without the placeholder for work to come.
 * @param {import("node-html-parser").HTMLElement} theme - a theme of the section.
 * @returns {import("node-html-parser").HTMLElement[]} its project cards.
 */
function projects(theme) {
  return theme.querySelectorAll(".work-card:not(.work-to-come)");
}

describe("research themes on the home page", () => {
  test("the themes run from the PhD foundation to what I work on now", () => {
    // A visitor reads the trajectory in order: where the work started, then where it is now.
    const stages = themes.map((theme) => theme.querySelector(".theme-stage")?.text.trim() ?? "");
    assert.ok(stages.length >= 3, "the section shows the themes");
    assert.match(stages[0], /foundation/i);
    assert.match(stages[0], /PhD/);
    for (const stage of stages.slice(1)) assert.match(stage, /now/i);
  });

  test("the LLMs in production theme lists the Privacy Coach and the evaluation workbench", () => {
    // The newest theme groups the Privacy Coach and the evaluation workbench under one heading.
    const theme = themes.find((card) => /LLMs in production/i.test(card.querySelector("h3")?.text));
    assert.ok(theme, "the theme is shown");
    const titles = projects(theme).map((card) => card.querySelector("h4")?.text ?? "");
    for (const name of [/Privacy Coach/, /evaluation workbench/i]) {
      assert.ok(
        titles.some((title) => name.test(title)),
        `the theme lists ${name}`,
      );
    }
  });

  test("every theme opens with its intro, then lists projects that say what kind and what was done", () => {
    // A visitor reads what the theme is about, then each project: is it a paper, a post or a
    // project, and what does it do.
    for (const theme of themes) {
      const title = theme.querySelector("h3")?.text.trim();
      assert.ok(title, "each theme has a title");
      assert.ok(theme.querySelector(".theme-intro")?.text.trim(), `${title}: intro`);
      const cards = projects(theme);
      assert.ok(cards.length > 0, `${title}: projects`);
      for (const card of cards) {
        const name = card.querySelector("h4")?.text.trim();
        assert.ok(name, `${title}: each project has a title`);
        assert.ok(card.querySelector(".work-kind")?.text.trim(), `${name}: kind`);
        assert.ok(card.querySelector("p:last-child")?.text.trim(), `${name}: what was done`);
      }
    }
  });

  test("every project figure names where it comes from", () => {
    // A figure from a paper or a project page is credited, and an illustration says it is not a result.
    const cards = themes.flatMap(projects).filter((card) => card.querySelector("img"));
    assert.ok(cards.length > 0, "the projects show figures");
    for (const card of cards) {
      assert.ok(card.querySelector(".figure-source")?.text.trim(), card.querySelector("h4")?.text);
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
