/**
 * Checks of the blog post "How do you know an AI assistant's guardrails work?"
 * (threat-model-ai-assistant): without JavaScript the reader gets every table and figure and no
 * empty viewer box, each viewer sits right above the table it reads, every
 * number in a table comes from the recorded results, the post leaks no
 * address, host or private link, and the blog lists it first.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { listSiteFiles, readPage, resolveToFile, siteRoot } from "./site-files.mjs";

const pagePath = "blog/threat-model-ai-assistant/index.html";
const post = readPage(pagePath);
const html = readFileSync(path.join(siteRoot, pagePath), "utf8");
const scriptFiles = listSiteFiles("assets/js/threat-model");
const scripts = scriptFiles.map((file) => readFileSync(path.join(siteRoot, file), "utf8"));
const styleFiles = post
  .querySelectorAll('link[rel="stylesheet"]')
  .map((link) => resolveToFile(pagePath, link.getAttribute("href")));

/** The viewer containers and the table each one reads. */
const viewers = { "v1-attack-path": "t-classes", "v2-guard-switch": "t-pairs", "v3-coverage": "t-coverage" };
const tableIds = [
  "t-classes",
  "t-layers",
  "t-recall",
  "t-recall-cost",
  "t-pairs",
  "t-coverage",
  "t-missions",
];

/** Text of a node that is not vouched for by data-reg (a recorded value) or data-noreg (a name). */
function unvouchedText(node) {
  if (node.nodeType === 3) return node.text;
  if (node.getAttribute?.("data-reg") !== undefined || node.getAttribute?.("data-noreg") !== undefined)
    return "";
  return node.childNodes.map(unvouchedText).join(" ");
}

describe("threat-model post without JavaScript", () => {
  test("every table and figure is in the page, and no viewer box shows", () => {
    // A reader with scripts off sees the full tables and figures, never an empty frame.
    for (const id of tableIds) assert.ok(post.querySelector(`table#${id} caption`), `table ${id}`);
    const figures = post.querySelectorAll("main figure img");
    assert.equal(figures.length, 6);
    for (const image of figures) {
      assert.ok(listSiteFiles().includes(resolveToFile(pagePath, image.getAttribute("src"))));
      assert.ok(image.getAttribute("alt").length > 40, "each figure is described in a sentence");
      assert.ok(Number(image.getAttribute("width")) > 0 && Number(image.getAttribute("height")) > 0);
    }
    for (const id of Object.keys(viewers)) {
      const viewer = post.querySelector(`#${id}`);
      assert.ok(viewer.hasAttribute("hidden"), `${id} is hidden until its script fills it`);
      assert.equal(viewer.childNodes.length, 0, `${id} holds nothing of its own`);
    }
    // No stylesheet may show a viewer that is still hidden.
    for (const file of styleFiles) {
      const css = readFileSync(path.join(siteRoot, file), "utf8");
      for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const onViewer = selectors.split(",").filter((one) => /\.tm-viewer(?![\w-])[^\s>+~]*\s*$/.test(one));
        if (!/\bdisplay\s*:/.test(body)) continue;
        for (const one of onViewer) assert.match(one, /:not\(\[hidden\]\)/, `${file}: ${one.trim()}`);
      }
    }
  });

  test("the long tables fold behind a labelled Table view switch", () => {
    // A reader can skip or open the 25-row and 48-row tables, and the filtered one starts open.
    const folded = post.querySelectorAll("details.tm-table");
    const holds = (details, id) => Boolean(details.querySelector(`table#${id}`));
    assert.ok(folded.some((details) => holds(details, "t-recall")));
    const coverage = folded.find((details) => holds(details, "t-coverage"));
    assert.ok(coverage.hasAttribute("open"));
    for (const details of folded) assert.match(details.querySelector("summary").text, /^Table view: /);
  });
});

describe("threat-model post content", () => {
  test("each viewer sits directly before the table it reads, and loads its script", () => {
    // The viewer's controls appear just above the table they act on, so the two read as one.
    for (const [viewerId, tableId] of Object.entries(viewers)) {
      const next = post.querySelector(`#${viewerId}`).nextElementSibling;
      assert.ok(next.querySelector(`table#${tableId}`), `${viewerId} comes right before ${tableId}`);
    }
    const loaded = post
      .querySelectorAll("script[src]")
      .map((script) => resolveToFile(pagePath, script.getAttribute("src")));
    for (const name of ["attack-path.js", "guard-switch.js", "coverage-filter.js"]) {
      assert.ok(loaded.includes(`assets/js/threat-model/${name}`), name);
      assert.equal(post.querySelector(`script[src$="${name}"]`).getAttribute("type"), "module");
    }
  });

  test("every number in the tables is tied to a recorded result", () => {
    // A count or a share a reader sees in a table comes from the results, never typed by hand;
    // ids such as LLM01 or A1, and names marked as such, are not counts.
    for (const id of tableIds) {
      for (const cell of post.querySelectorAll(`table#${id} :is(td, th)`)) {
        const loose = unvouchedText(cell).match(/(?<![\w.])\d+/);
        assert.equal(loose, null, `${id}: "${cell.text.trim()}" has a number without its source`);
      }
    }
    assert.ok(post.querySelectorAll("table [data-reg]").length > 100, "the tables carry their numbers");
  });

  test("no address, host name or private repository appears in the page or its scripts", () => {
    // The made-up company's quotes show placeholders, and the project's code is not linked.
    const visible = post.querySelector("main").text;
    const privateRepository = /github\.com\/mmarsot\//i; // no code repository is linked from the post
    for (const [name, text] of [
      ["page text", visible],
      ...scriptFiles.map((file, i) => [file, scripts[i]]),
    ]) {
      assert.doesNotMatch(text, /[\w.+-]+@[\w-]+\.[\w.-]+/, `${name}: an email address`);
      assert.doesNotMatch(text, /\b\d{1,3}(?:\.\d{1,3}){3}\b/, `${name}: an IP address`);
      // A host name, but not a method call such as pattern.test(text).
      assert.doesNotMatch(
        text,
        /\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|internal|local|corp|lan|test)\b(?!\s*\()/i,
        `${name}: a host name`,
      );
      assert.doesNotMatch(text, privateRepository, name);
    }
    assert.doesNotMatch(html, privateRepository);
    assert.doesNotMatch(html, /mailto:/i);
  });

  test("the post ends with its References, and each one is linked earlier in the text", () => {
    // A reader meets every source where it is used, then finds it again in the list at the end.
    const sections = post.querySelectorAll("main > section");
    const last = sections.at(-1);
    assert.equal(last.querySelector("h2").text.trim(), "References");
    const before = new Set(
      sections
        .slice(0, -1)
        .flatMap((section) => section.querySelectorAll("a[href]").map((a) => a.getAttribute("href"))),
    );
    const cited = last.querySelectorAll(".references li a[href]").map((a) => a.getAttribute("href"));
    assert.equal(cited.length, last.querySelectorAll(".references li").length);
    for (const href of cited) assert.ok(before.has(href), `${href} is linked in the text`);
  });

  test("the blog lists the post first, with its figure described", () => {
    // The newest published post leads the blog page and opens this post.
    const blog = readPage("blog/index.html");
    const first = blog.querySelector(".post-list > .post-card");
    assert.equal(
      resolveToFile("blog/index.html", first.querySelector("h3 a").getAttribute("href")),
      pagePath,
    );
    const image = first.querySelector("img");
    const inPost = post
      .querySelectorAll("main figure img")
      .find((img) => img.getAttribute("src").endsWith(path.posix.basename(image.getAttribute("src"))));
    assert.ok(inPost, "the card shows one of the post's figures");
    assert.equal(image.getAttribute("alt"), inPost.getAttribute("alt"));
  });
});
