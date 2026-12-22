/**
 * Checks of the Insusty Privacy Coach project page's opening: what a visitor types and what the
 * chatbot gets, as a picture under the title, before any text.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { FIGURES_COACH } from "../tools/blog-figures/build.mjs";
import { coachOpeningFigure } from "../tools/blog-figures/coach-opening.mjs";
import { readPage, siteRoot } from "./site-files.mjs";

const document = readPage("projects/insusty-privacy-coach/index.html");

describe("the Privacy Coach page's opening", () => {
  test("the picture comes right after the title and is what the generator draws", () => {
    // A visitor sees what the extension does before reading; the picture is never edited by hand.
    const opening = document.querySelector(".hero > h1").nextElementSibling;
    assert.ok(opening.querySelector("img[src$='/opening.svg']"));
    const served = readFileSync(path.join(siteRoot, FIGURES_COACH, "opening.svg"), "utf8");
    assert.equal(served, coachOpeningFigure());
  });

  test("the picture's alt text says what is replaced", () => {
    // Someone who cannot see the picture still learns what the chatbot gets.
    const alt = document.querySelector("img[src$='/opening.svg']").getAttribute("alt");
    const drawn = [...coachOpeningFigure().matchAll(/\[[A-Z]+\]/g)].map(([label]) => label);
    assert.ok(drawn.length > 0);
    for (const label of drawn) assert.ok(alt.includes(label), `${label} is in the alt text`);
  });
});
