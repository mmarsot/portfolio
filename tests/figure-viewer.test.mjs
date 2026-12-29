/**
 * Figures open full size (`site/assets/js/figure-viewer.js`): every page with a still figure offers
 * it, a tap on the figure or on its button shows it larger than on the page, any tap closes it, and
 * it grows from its place only for a visitor who has not asked for less motion.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { parse } from "node-html-parser";
import { listPages, readPage, siteRoot } from "./site-files.mjs";

const { enlargeableFigures, enlargedWidth, setUpFigureViewer } = await import(
  pathToFileURL(path.join(siteRoot, "assets/js/figure-viewer.js")).href
);
const POST = "blog/compressing-gliner/index.html";

/** Just enough of a browser around a published page for the viewer's script to work in. */
function openInBrowser(page, { windowWidth = 390, lessMotion = false } = {}) {
  const document = readPage(page);
  const upgrade = (element) => {
    const listeners = {};
    return Object.assign(element, {
      style: {},
      addEventListener: (type, listener) => (listeners[type] = listener),
      click: () => listeners.click(),
      showModal: () => (element.shown = true),
      close: () => (element.shown = false),
      getBoundingClientRect: () => ({ width: windowWidth - 40 }),
    });
  };
  document.querySelectorAll("*").forEach(upgrade);
  document.createElement = (tag) => upgrade(parse(`<${tag}></${tag}>`).firstChild);
  const browser = { document, innerWidth: windowWidth, animations: 0 };
  document.startViewTransition = (change) => {
    browser.animations += 1;
    change();
    return { finished: Promise.resolve() };
  };
  browser.matchMedia = () => ({ matches: lessMotion });
  browser.getComputedStyle = () => ({ backgroundColor: "rgb(255, 255, 255)" });
  setUpFigureViewer(browser);
  browser.dialog = document.querySelector("dialog");
  return browser;
}

/** The first figure of a page, the button the script gave it, and what the viewer then shows. */
function firstFigure(browser) {
  const image = enlargeableFigures(browser.document)[0];
  const button = image.closest("figure").querySelector("button");
  const shown = () => browser.dialog.querySelector("img");
  return { image, button, shown };
}

describe("figures open full size", () => {
  test("every page with a still figure offers to open it", () => {
    // A new post or paper gets the button too, without anyone remembering to ask for it.
    const pages = listPages().filter((page) => enlargeableFigures(readPage(page)).length > 0);
    assert.ok(pages.includes(POST) && pages.includes("research/index.html"));
    for (const page of pages) {
      const document = readPage(page);
      const scripts = document.querySelectorAll("script[type='module']").map((s) => s.getAttribute("src"));
      assert.ok(
        scripts.some((src) => src.endsWith("assets/js/figure-viewer.js")),
        `${page} runs the viewer`,
      );
      const sheets = document.querySelectorAll("link[rel='stylesheet']").map((l) => l.getAttribute("href"));
      assert.ok(
        sheets.some((href) => href.endsWith("assets/css/figure-viewer.css")),
        `${page} styles it`,
      );
    }
  });

  test("a Blog card's picture is left to open its post", () => {
    assert.deepEqual(enlargeableFigures(readPage("blog/index.html")), []);
  });

  test("the figure or its button opens it larger than on the page, and a tap closes it", () => {
    for (const tapped of ["image", "button"]) {
      const browser = openInBrowser(POST);
      const figure = firstFigure(browser);
      assert.equal(figure.button.getAttribute("aria-label"), "Enlarge figure");
      figure[tapped].click();
      assert.equal(browser.dialog.shown, true, `a tap on the ${tapped} opens it`);
      const large = figure.shown();
      assert.equal(large.getAttribute("src"), figure.image.getAttribute("src"));
      assert.equal(large.getAttribute("alt"), figure.image.getAttribute("alt"));
      assert.ok(parseInt(large.style.width, 10) > figure.image.getBoundingClientRect().width);
      browser.dialog.click();
      assert.equal(browser.dialog.shown, false, "a tap closes it");
    }
  });

  test("it grows from its place only when less motion is not asked for", () => {
    for (const [lessMotion, animations] of [
      [false, 2],
      [true, 0],
    ]) {
      const browser = openInBrowser(POST, { lessMotion });
      firstFigure(browser).button.click();
      browser.dialog.click();
      assert.equal(browser.animations, animations, `less motion: ${lessMotion}`);
    }
  });

  test("a phone lets a wide figure spill over to be moved around; a wide screen keeps it in view", () => {
    const wideDrawing = { drawnWidth: 960, shownWidth: 340 };
    assert.equal(enlargedWidth({ ...wideDrawing, windowWidth: 390 }), 960);
    assert.equal(enlargedWidth({ drawnWidth: 1400, shownWidth: 340, windowWidth: 390 }), 975);
    assert.equal(enlargedWidth({ drawnWidth: 1400, shownWidth: 600, windowWidth: 1280 }), 1216);
    // A small drawing is still enlarged.
    assert.equal(enlargedWidth({ drawnWidth: 380, shownWidth: 340, windowWidth: 390 }), 510);
  });
});
