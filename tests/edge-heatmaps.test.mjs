/**
 * Part 2's error study: each failure sits in the middle of its row between its nearest training
 * objects of the true class (left) and of the network's answer (right); a colour choice under the
 * row switches all three scans to two heatmaps that run from the left class to the right one; and the
 * text says what each case shows and its likely cause.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { POST_2 } from "../tools/blog-figures/build.mjs";
import { readPage, siteRoot } from "./site-files.mjs";

const { decode } = await import(pathToFileURL(path.join(siteRoot, "assets/js/pc-view/decode.js")).href);
const document = readPage(`${POST_2}/index.html`);
const { cases } = JSON.parse(
  readFileSync(new URL("../tools/blog-figures/part-2-edge-cases.json", import.meta.url), "utf8"),
);
const load = (file) => decode(new Uint8Array(readFileSync(path.join(siteRoot, POST_2, file))).buffer);
const css = (name) => readFileSync(path.join(siteRoot, "assets/css", name), "utf8");
/** Every value of one custom property in a stylesheet, light theme first. */
const values = (text, name) =>
  [...text.matchAll(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, "g"))].map((m) => m[1]);
/** Hue in degrees and saturation 0..1 of a #rrggbb colour. */
function hueOf(hex) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  const chroma = max - min;
  const saturation = max === 0 ? 0 : chroma / max;
  if (chroma === 0) return { hue: 0, saturation };
  const hue = max === r ? ((g - b) / chroma) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  return { hue: (hue * 60 + 360) % 360, saturation };
}
const caption = (figure) => figure.querySelector("figcaption").text.replace(/\s+/g, " ").trim();

describe("part 2's error study", () => {
  test("each failure sits between its nearest true-class object and its nearest answer-class object", () => {
    // A reader sees the failure in the middle, with its true label and the network's answer,
    // the nearest object of the true class on the left and of the answer on the right.
    cases.forEach(({ id, true: truth, predicted }, index) => {
      const row = document.getElementById(`case-${index + 1}`).parentNode;
      const [left, middle, right] = row.querySelectorAll(":scope > figure");
      assert.equal(middle.getAttribute("id"), `case-${index + 1}`);
      assert.equal(middle.querySelector("pc-view").getAttribute("src"), `bundles/objects/${id}.pcv`);
      assert.equal(caption(middle), `True label ${truth} Prediction ${predicted.after}`);
      assert.match(caption(left), new RegExp(`^Nearest training ${truth}\\b`));
      assert.match(caption(right), new RegExp(`^Nearest training ${predicted.after}\\b`));
    });
  });

  test("the choice under each row offers the scan's colouring and two heatmaps from left to right", () => {
    // Each choice recolours its case with a channel the case's bundle holds; each heatmap runs from
    // the true class (the key's left end, under the left object) to the answer (its right end).
    cases.forEach(({ id, true: truth, predicted }, index) => {
      const lens = document.querySelector(`.case-lens[data-case="case-${index + 1}"]`);
      const choices = lens.querySelectorAll("input[type=radio]").map((input) => input.getAttribute("value"));
      const { channels } = load(`bundles/objects/${id}.pcv`);
      assert.deepEqual(
        choices,
        channels.map(({ name }) => name),
      );
      assert.equal(lens.querySelector(".case-end-low").text, truth);
      assert.equal(lens.querySelector(".case-end-high").text, predicted.after);
      for (const { kind, low, high, frames } of channels.slice(1)) {
        assert.equal(kind, "diverging");
        assert.match(low, new RegExp(truth), id);
        assert.match(high, new RegExp(predicted.after), id);
        assert.ok(frames[0].some((value) => value < 0) && frames[0].some((value) => value > 0), id);
      }
    });
  });

  test("the choice recolours all three scans of a row on one scale", () => {
    // Switching a row to a heatmap also colours the two neighbours, so a reader can compare the
    // failure with an object of each class: the three viewers share a group (which shares the
    // channel), and each bundle holds the same heatmaps with the same ends and the same scale.
    cases.forEach(({ id }, index) => {
      const row = document.getElementById(`case-${index + 1}`).parentNode;
      const viewers = row.querySelectorAll("pc-view");
      assert.equal(viewers.length, 3, id);
      assert.equal(new Set(viewers.map((viewer) => viewer.getAttribute("group"))).size, 1, id);
      const heatmaps = viewers.map((viewer) =>
        load(viewer.getAttribute("src"))
          .channels.slice(1)
          .map(({ name, title, low, high, scale }) => ({ name, title, low, high, scale })),
      );
      assert.deepEqual(heatmaps[0], heatmaps[1], id);
      assert.deepEqual(heatmaps[2], heatmaps[1], id);
      assert.deepEqual(
        heatmaps[1].map(({ name }) => name),
        ["swap", "direction"],
      );
    });
  });

  test("the text explains each heatmap under the name its choice shows", () => {
    // A reader who picks a heatmap finds the paragraph that says how to read it.
    const leads = document.querySelectorAll("#edge-cases p > strong").map((strong) => strong.text.trim());
    const names = document.querySelectorAll(".case-choice label").map((label) => label.text.trim());
    for (const name of new Set(names.filter((name) => name !== "Object")))
      assert.ok(leads.includes(`${name}.`), `a paragraph opens "${name}."`);
  });

  test("each case says what we see and its likely cause", () => {
    // Under each row, one paragraph reads the case and names where the error most likely comes from.
    for (const index of cases.keys()) {
      const lens = document.querySelector(`.case-lens[data-case="case-${index + 1}"]`);
      const text = lens.nextElementSibling.text.replace(/\s+/g, " ");
      assert.match(text, /What we see\./);
      assert.match(text, /Likely cause: the (data|labels|model)\./);
    }
  });

  test("the case heatmaps use no blue, the colour that marks the object", () => {
    // A reader who switches a case to a heatmap does not see blue points that would read as
    // "object": every coloured stop of the ramp, in both themes, sits well away from the object's hue.
    const objects = values(css("pc-view-palette.css"), "--pcv-category-1");
    const study = css("case-study.css");
    for (let stop = 1; stop <= 5; stop += 1) {
      values(study, `--pcv-diverging-${stop}`).forEach((colour, theme) => {
        const { hue, saturation } = hueOf(colour);
        if (saturation < 0.2) return; // the grey middle carries no hue
        const object = hueOf(objects[theme]).hue;
        const apart = Math.min(Math.abs(hue - object), 360 - Math.abs(hue - object));
        assert.ok(
          apart >= 45,
          `stop ${stop} (${colour}) is ${Math.round(apart)} degrees from the object blue`,
        );
      });
    }
  });
});
