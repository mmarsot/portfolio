/**
 * Home page checks. The introduction shows a photo of the person the site is
 * about. For "What I work on": the research themes read as a
 * trajectory from the PhD foundation to what I work on now, each theme opens
 * with its own intro then lists its projects, every project says what kind of
 * work it is and what was done, every figure names its source, work still
 * being written leads nowhere, the workbench card leads to its public code,
 * and no page sends a visitor to a private repository.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { listPages, readPage, resolveToFile } from "./site-files.mjs";

const home = readPage("index.html");
const themes = home.querySelectorAll("#work .theme");

/** Repositories whose code is private: a link to them is a dead end for a visitor. */
const privateRepositories = [
  /github\.com\/mmarsot\/ai-eval-workbench-private/i,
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

describe("introduction on the home page", () => {
  test("the introduction shows a photo that names the person in it", () => {
    // A visitor sees who the site is about, and a screen reader says whose photo it is.
    const portrait = home.querySelector(".hero img");
    assert.ok(portrait, "the introduction shows a photo");
    assert.match(portrait.getAttribute("alt"), /Mathieu Marsot/);
  });
});

describe("research themes on the home page", () => {
  test("the themes run from the PhD foundation to what I work on now", () => {
    // A visitor reads the trajectory in order: where the work started, then where it is now.
    const stages = themes.map((theme) => theme.querySelector(".theme-stage")?.text.trim() ?? "");
    assert.ok(stages.length >= 3, "the section shows the themes");
    assert.match(stages[0], /foundation/i);
    assert.match(stages[0], /PhD/);
    for (const stage of stages.slice(1)) assert.match(stage, /now/i);
  });

  test("the LLMs in production theme lists the Privacy Coach, the GLiNER post and the workbench", () => {
    // The newest theme shows its three pieces of work in order: the Privacy Coach, the post on
    // compressing its GLiNER model, then the evaluation workbench.
    const theme = themes.find((card) => /LLMs in production/i.test(card.querySelector("h3")?.text));
    assert.ok(theme, "the theme is shown");
    const titles = projects(theme).map((card) => card.querySelector("h4")?.text ?? "");
    assert.equal(titles.length, 3);
    [/Privacy Coach/, /Compressing GLiNER/, /evaluation workbench/i].forEach((name, index) =>
      assert.match(titles[index], name),
    );
  });

  test("the point-cloud series card opens part 1 and links every part", () => {
    // A visitor goes straight to the series from the home page, or picks a part, without a stop
    // at the blog listing.
    const card = themes
      .flatMap(projects)
      .find((item) => /point-cloud classifier/.test(item.querySelector("h4")?.text));
    assert.equal(card.querySelector("h4 a").getAttribute("href"), "blog/point-cloud-classifier-part-1/");
    const parts = card.querySelectorAll(".work-parts a");
    assert.deepEqual(
      parts.map((link) => [link.text.trim(), link.getAttribute("href")]),
      [1, 2, 3].map((n) => [`Part ${n}`, `blog/point-cloud-classifier-part-${n}/`]),
    );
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

  test("wherever the made-up chair drawing appears, the page says it is not a result", () => {
    // The drawing has an importance legend, so a visitor must be told beside it that it is an
    // illustration, not an attribution anyone measured.
    const drawings = listPages().flatMap((page) =>
      readPage(page)
        .querySelectorAll("img")
        .filter((image) => image.getAttribute("src").endsWith("attribution-sketch.svg"))
        .map((image) => ({ page, around: image.parentNode.text.replace(/\s+/g, " ") })),
    );
    assert.ok(drawings.length > 0, "the drawing is shown");
    for (const { page, around } of drawings) assert.match(around, /illustration .*not a result/i, page);
  });

  test("the Privacy Coach card's diagram has titles large enough to read", () => {
    // On a desktop screen the card is about 270 px wide and its picture 160 px tall; a visitor
    // reads every label of the diagram there, at 11 px or more.
    const card = themes
      .flatMap(projects)
      .find((item) => /Privacy Coach/.test(item.querySelector("h4")?.text));
    const file = resolveToFile("index.html", card.querySelector("img").getAttribute("src"));
    const diagram = readPage(file).querySelector("svg");
    const [, , width, height] = diagram.getAttribute("viewBox").split(" ").map(Number);
    const scale = Math.min(270 / width, 160 / height);
    const labels = diagram.querySelectorAll("text");
    assert.ok(labels.length > 0, "the diagram has labels");
    for (const label of labels) {
      assert.ok(Number(label.getAttribute("font-size")) * scale >= 11, label.text);
    }
  });

  test("the workbench card opens its public code", () => {
    // A visitor who wants to see how the evaluations are built reaches the repository from the card.
    const card = themes
      .flatMap(projects)
      .find((item) => /evaluation workbench/i.test(item.querySelector("h4")?.text));
    assert.equal(
      card.querySelector("h4 a.card-link")?.getAttribute("href"),
      "https://github.com/mmarsot/ai-eval-workbench",
    );
    assert.doesNotMatch(card.text, /private/i);
  });

  test("work still in progress is marked as such and is not a link", () => {
    // A post not written yet has no page, so the theme names it without leading to an empty page.
    // The home page need not list one: the point-cloud series is complete in its first version.
    for (const item of home.querySelectorAll("#work .work-in-progress")) {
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
