/**
 * Research page checks: a visitor can read the thesis and every paper for
 * free where a free copy exists, code is credited to its owner, citations
 * match their papers, and the thesis and its defence slides are served by the site.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { readPage, resolveToFile, siteRoot } from "./site-files.mjs";

const pagePath = "research/index.html";
const page = readPage(pagePath);
const papers = page.querySelectorAll(".paper-card");

/** Hosts that give the full text away: arXiv preprints and the HAL open archive. */
const freeHosts = new Set(["arxiv.org", "theses.hal.science", "hal.science"]);
/** The 2020 journal paper has no free copy, so its publisher's page comes first. */
const noFreeCopy = new Set(["paper-compag-2020"]);
/** The 2020 paper predates the PhD and is not about 3D human motion. */
const notOnMotion = new Set(["paper-compag-2020"]);
/** Counts as the lead writes them. */
const countWords = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

/**
 * The site file a link on the Research page points to, or null when it leaves the site.
 * @param {import("node-html-parser").HTMLElement | null} link - an anchor.
 * @returns {string | null} the file relative to the site root.
 */
function siteFile(link) {
  const href = link?.getAttribute("href") ?? "";
  return /^[a-z]+:/i.test(href) ? null : resolveToFile(pagePath, href);
}

describe("research page", () => {
  test("the page lists the papers", () => {
    // Guards the checks below from passing on an empty list.
    assert.ok(papers.length >= 5);
  });

  test("the introduction counts the 3D human motion papers the page lists", () => {
    // A peer who counts the papers finds the number the introduction gives.
    const motionPapers = papers.filter((paper) => !notOnMotion.has(paper.id)).length;
    const lead = page.querySelector("main .lead").text;
    const count = /thesis and (\w+) papers on 3D human motion/i.exec(lead)?.[1]?.toLowerCase();
    assert.equal(countWords.indexOf(count), motionPapers, `the lead says "${count}"`);
  });

  test("the 2020 paper's publisher link is its DOI", () => {
    // A DOI keeps working when the publisher moves the page, and link checkers can follow it.
    const first = page.getElementById("paper-compag-2020").querySelector(".paper-actions a");
    assert.equal(new URL(first.getAttribute("href")).hostname, "doi.org");
  });

  test("paper pictures below the thesis load only when a visitor scrolls to them", () => {
    // The first screen loads fast on a phone: the paper list's pictures wait until they are needed.
    for (const image of page.querySelectorAll(".paper-card img")) {
      assert.equal(image.getAttribute("loading"), "lazy", image.getAttribute("src"));
    }
  });

  test("every paper's first link is its free full text, except the 2020 paper", () => {
    // A visitor reads the paper without a paywall whenever a free copy exists.
    for (const paper of papers) {
      const first = paper.querySelector(".paper-actions a");
      const host = new URL(first.getAttribute("href")).hostname;
      if (noFreeCopy.has(paper.id)) continue;
      assert.ok(freeHosts.has(host), `${paper.id} starts with ${host}`);
    }
  });

  test("the 3DV 2022 code link goes to INRIA's GitLab and the card says INRIA owns it", () => {
    // The code belongs to INRIA: the card links to its home there and credits it.
    const paper = page.getElementById("paper-3dv-2022");
    const code = paper.querySelectorAll("a").find((link) => /code/i.test(link.text));
    assert.equal(new URL(code.getAttribute("href")).hostname, "gitlab.inria.fr");
    assert.match(paper.text, /belongs to INRIA/);
  });

  test("every paper's BibTeX link is a file of the site that cites that paper", () => {
    // The citation a visitor copies names the paper on the card.
    const normalize = (text) => text.toLowerCase().replace(/\s+/g, " ").trim();
    for (const paper of papers) {
      const file = siteFile(paper.querySelectorAll("a").find((link) => link.text.trim() === "BibTeX"));
      assert.ok(file && existsSync(path.join(siteRoot, file)), `${paper.id} BibTeX file`);
      const bibtex = readFileSync(path.join(siteRoot, file), "utf8");
      const title = /title = \{(.+)\},/.exec(bibtex)?.[1] ?? "";
      assert.equal(normalize(title), normalize(paper.querySelector("h3").text), paper.id);
    }
  });

  test("the thesis link opens a PDF served by the site", () => {
    // The thesis stays readable even if the archive moves: the site keeps its own copy.
    const link = page.querySelectorAll("#thesis a").find((anchor) => /read the thesis/i.test(anchor.text));
    const file = siteFile(link);
    assert.ok(file?.endsWith(".pdf") && existsSync(path.join(siteRoot, file)));
  });

  test("the defence slides link opens a PDF served by the site", () => {
    // The slides are a PDF export a browser opens directly, kept beside the thesis.
    const link = page.querySelectorAll("#thesis a").find((anchor) => /defen[cs]e slides/i.test(anchor.text));
    const file = siteFile(link);
    assert.ok(file?.endsWith(".pdf") && existsSync(path.join(siteRoot, file)));
  });
});
