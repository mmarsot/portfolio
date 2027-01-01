/**
 * The type and controls of the reworked posts, parts 1 to 3 of the point-cloud series and
 * the quantization post, "Compressing GLiNER" and "Fool the scorer", read from every stylesheet they load: no text smaller than 13px, no
 * labels in capitals, and every kind of control at least 44px, the size of a fingertip
 * (`site/assets/css/post-reading.css`).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { readPage, siteRoot } from "./site-files.mjs";

const reworked = [
  ...[1, 2, 3].map((part) => `blog/point-cloud-classifier-part-${part}/index.html`),
  "blog/model-quantization/index.html",
  "blog/compressing-gliner/index.html",
  "blog/fool-the-scorer/index.html",
];
/** 13px at the browser's default 16px root size. */
const SMALLEST_REM = 13 / 16;
const FINGERTIP_REM = 44 / 16;

/** Every stylesheet a page loads, as [file, text]. */
function stylesheets(page) {
  return readPage(page)
    .querySelectorAll("link[rel='stylesheet']")
    .map((link) => path.join(siteRoot, path.dirname(page), link.getAttribute("href")))
    .map((file) => [path.relative(siteRoot, file), readFileSync(file, "utf8")]);
}

/** A CSS size in rem, for rem and px values; null for relative units such as em. */
function rem(value) {
  const match = /^([\d.]+)(rem|px)$/.exec(value);
  if (!match) return null;
  return match[2] === "rem" ? Number(match[1]) : Number(match[1]) / 16;
}

describe("the reworked posts' type and controls", () => {
  test("no text is set smaller than 13px", () => {
    // Small labels (step counters, layer names, viewer hints, credit lines) stay readable; a size
    // in em follows its parent and is left to the parent's own size.
    for (const page of reworked) {
      for (const [file, css] of stylesheets(page)) {
        for (const [, value] of css.matchAll(/font-size:\s*([\d.]+(?:rem|px))/g)) {
          assert.ok(rem(value) >= SMALLEST_REM, `${file}: font-size ${value}`);
        }
        for (const [, value] of css.matchAll(/font:[^;]*?\s([\d.]+(?:rem|px))[\s/]/g)) {
          assert.ok(rem(value) >= SMALLEST_REM, `${file}: font ${value}`);
        }
      }
    }
  });

  test("no label is set in capitals", () => {
    // Labels read in sentence case, as written; capitals and letter-spaced labels are a
    // generated-page look the posts avoid.
    for (const page of reworked) {
      for (const [file, css] of stylesheets(page)) {
        assert.doesNotMatch(css, /text-transform:\s*uppercase/, file);
      }
    }
  });

  test("every kind of control the posts show is at least 44px tall", () => {
    // The viewers build buttons, sliders and menus, and the markup holds folds, a file picker and
    // checkbox or radio labels: each kind gets a rule that makes it at least a fingertip tall.
    const css = readFileSync(path.join(siteRoot, "assets/css/post-reading.css"), "utf8");
    const covered = [...css.matchAll(/([^{}]+)\{[^}]*min-height:\s*([\d.]+rem)/g)]
      .filter(([, , size]) => rem(size) >= FINGERTIP_REM)
      .map(([, selector]) => selector);
    const kinds = {
      button: "button",
      select: "select",
      summary: "summary",
      slider: 'input[type="range"]',
      "file picker": 'input[type="file"]',
    };
    for (const [kind, name] of Object.entries(kinds)) {
      assert.ok(
        covered.some((selector) => selector.includes(name)),
        kind,
      );
    }
    const labelled = covered.filter((selector) => /label:has\(/.test(selector)).join(" ");
    for (const page of reworked) {
      for (const input of readPage(page).querySelectorAll(
        "label > input[type='checkbox'], label > input[type='radio']",
      )) {
        const type = input.getAttribute("type");
        assert.ok(labelled.includes(`[type="${type}"]`), `${page}: a ${type}`);
      }
    }
  });
});
