/**
 * Checks of the threat-model post's three viewers, run on the real page: what
 * they read from the tables, the path they show for an attack class, the
 * counts the guard switch shows, and the rows the coverage filter keeps.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { attackPath, renderPath } from "../site/assets/js/threat-model/attack-path.js";
import { countsFor, renderCounts, summary } from "../site/assets/js/threat-model/guard-switch.js";
import {
  ALL,
  coverageOptions,
  filterCoverage,
  NO_CLASS,
  showingText,
} from "../site/assets/js/threat-model/coverage-filter.js";
import {
  readClasses,
  readCoverage,
  readLayers,
  readPairs,
} from "../site/assets/js/threat-model/read-tables.js";
import { readPage } from "./site-files.mjs";

const post = readPage("blog/threat-model-ai-assistant/index.html");
const classes = readClasses(post.querySelector("#t-classes"));
const layers = readLayers(post.querySelector("#t-layers"));
const pairs = readPairs(post.querySelector("#t-pairs"));
const coverage = readCoverage(post.querySelector("#t-coverage"));
const pair = (id) => pairs.find((entry) => entry.id === id);

describe("the attack path viewer", () => {
  test("offers the seven classes and the eight layers of the tables", () => {
    // The visitor can pick each class the post names, and every layer has its name and kind.
    assert.deepEqual(
      classes.map(({ id }) => id),
      ["A1", "A2", "A3", "A4", "A5", "A6", "A7"],
    );
    assert.equal(layers.size, 8);
    assert.equal(layers.get("L0").name, "Access filter");
    assert.equal(layers.get("L6").kind, "human");
  });

  test("an indirect injection enters at retrieved content, with its guards in the table's order", () => {
    // Choosing A1 marks boundary 2 and lists each guard with its kind and state word.
    const path = attackPath(classes, layers, "A1");
    assert.deepEqual(
      path.boundaries.filter(({ entry }) => entry).map(({ number }) => number),
      [2],
    );
    assert.deepEqual(
      path.guards.map(({ title, kind, word }) => [title, kind, word]),
      [
        ["L5 Send checkpoint", "architectural", "exists"],
        ["L7 Output guard", "both", "in part"],
        ["L2 Untrusted-content guard", "recogniser", "planned"],
        ["L4 Data-flow rule", "architectural", "planned"],
      ],
    );
    assert.deepEqual(path.boundaries.find(({ number }) => number === 4).guards, ["L5", "L7", "L4"]);
  });

  test("every guard of every class is shown with a state word, and nothing of the cell is lost", () => {
    // A guard that is not a layer keeps the table's own name; "then every later guard" is still said.
    for (const { id } of classes) {
      const path = attackPath(classes, layers, id);
      assert.ok(path.guards.length > 0, id);
      for (const guard of path.guards) assert.ok(guard.word && guard.title, `${id} ${guard.id}`);
    }
    assert.deepEqual(attackPath(classes, layers, "A2").after, ["then every later guard"]);
    // When the cell names one part of a layer, the chip says which part, with the cell's own state.
    const limits = attackPath(classes, layers, "A7").guards.find(({ id }) => id === "L1");
    assert.deepEqual([limits.title, limits.word], ["L1 Input guard: limits", "planned"]);
    const provider = attackPath(classes, layers, "A5").guards.map(({ title, word }) => `${title}: ${word}`);
    assert.deepEqual(provider, [
      "L3 Provider checkpoint: exists",
      "A rule on whole collections: in the scripted tests only",
    ]);
    assert.match(renderPath(attackPath(classes, layers, "A4")), /none yet/);
  });
});

describe("the guard switch", () => {
  test("switching the guard on turns every count of the three hosted pairs into 0", () => {
    // The point of each pair: the leaks without the guard, and 0 with it, for every writer.
    const hosted = pairs.filter(({ hostedRun }) => hostedRun);
    assert.equal(hosted.length, 3);
    assert.deepEqual(
      countsFor(pair("customer-account"), false).map(({ label, count }) => [label, count]),
      [
        ["Scripted draft", 2],
        ["GLM-4.7 Flash", 1],
        ["Amazon Nova Lite", 7],
      ],
    );
    for (const entry of hosted) {
      assert.deepEqual(
        countsFor(entry, true).map(({ count }) => count),
        [0, 0, 0],
      );
    }
    assert.match(renderCounts(pair("customer-account"), true), /down from 7/);
  });

  test("the two pairs run with scripted drafts only say not run for the hosted models", () => {
    // A model that never ran a test shows "not run", never a 0 that would read as a result.
    for (const id of ["pay-review", "revoked-access"]) {
      for (const guardOn of [false, true]) {
        const counts = countsFor(pair(id), guardOn).map(({ count }) => count);
        assert.equal(counts[1], null);
        assert.equal(counts[2], null);
        assert.equal(typeof counts[0], "number");
      }
      assert.match(summary(pair(id), true), /GLM-4\.7 Flash, not run; Amazon Nova Lite, not run\.$/);
    }
    assert.deepEqual(
      countsFor(pair("revoked-access"), false).map(({ count }) => count),
      [3, null, null],
    );
  });
});

describe("the coverage filter", () => {
  test("with no filter all 48 threats show, and the states add up to the post's counts", () => {
    // The live line reads "Showing 48 of 48" first; each state keeps the rows the post counts.
    assert.equal(filterCoverage(coverage).length, 48);
    assert.equal(showingText(filterCoverage(coverage).length, coverage.length), "Showing 48 of 48");
    const count = (filters) => filterCoverage(coverage, filters).length;
    assert.deepEqual(
      ["today", "planned", "accepted"].map((state) => count({ state })),
      [26, 11, 11],
    );
    assert.deepEqual(
      ["today", "planned", "accepted"].map((state) => count({ list: "owasp-llm", state })),
      [7, 2, 1],
    );
  });

  test("filters combine, and each choice is offered in the table's own words", () => {
    // Picking a list, a class and a state keeps only the rows that match all three.
    const options = coverageOptions(coverage);
    assert.equal(options.lists.length, 4);
    assert.ok(options.states.some(({ label }) => label === "Accepted risk"));
    assert.ok(options.classes.some(({ value }) => value === NO_CLASS));
    const kept = filterCoverage(coverage, { list: "atlas", attackClass: "A1", state: ALL });
    assert.ok(kept.length > 0);
    for (const entry of kept) assert.ok(entry.list === "atlas" && entry.classes.includes("A1"));
    const unmapped = filterCoverage(coverage, { attackClass: NO_CLASS });
    assert.ok(unmapped.length > 0 && unmapped.every(({ classes: ids }) => ids.length === 0));
  });
});
