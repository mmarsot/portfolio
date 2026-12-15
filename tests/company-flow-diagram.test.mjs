/**
 * Workflow player map checks: the company map a visitor watches, on a
 * desktop and on a phone, and the panel under it for a step or a picked box.
 * The data is the recorded export (site/assets/data/company-flow/bundle.json).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { parse as parseHtml } from "node-html-parser";
import { siteRoot } from "./site-files.mjs";

const bundle = JSON.parse(readFileSync(path.join(siteRoot, "assets/data/company-flow/bundle.json"), "utf8"));
const siteModule = (file) => import(pathToFileURL(path.join(siteRoot, file)).href);
const { readExport } = await siteModule("assets/js/company-flow/data.js");
const diagram = await siteModule("assets/js/company-flow/diagram.js");
const inspect = await siteModule("assets/js/company-flow/inspect.js");
const nodeView = await siteModule("assets/js/company-flow/node-view.js");
const model = readExport(bundle);
const runs = model.scenarios.flatMap((scenario) => scenario.runs);
const runNamed = (name) => runs.find((run) => run.name === name);
// Reads <pre> as markup, as a browser does, so the marks inside a text count.
const parse = (html) => parseHtml(html, { blockTextElements: { script: true, style: true } });
const draw = (run, index) =>
  parse(diagram.renderDiagram(diagram.layoutRun(model, run), run, index, model.company));
const worldValue = (id) => bundle.world.values.find((value) => value.value_id === id).value;

describe("workflow player diagram", () => {
  test("every person and system of a run is drawn whole, inside the picture, with none overlapping", () => {
    // A box cut off at the edge or hidden under another can't be read or
    // clicked, on the desktop drawing or the phone one.
    const half = { x: diagram.nodeSize.width / 2, y: diagram.nodeSize.height / 2 };
    for (const [shape, { viewBox }] of Object.entries(diagram.layouts))
      for (const run of runs) {
        const { width, height } = viewBox;
        const { nodes } = diagram.layoutRun(model, run, shape);
        for (const node of nodes) {
          assert.ok(node.x - half.x >= 0 && node.x + half.x <= width, `${shape}: ${node.id} fits across`);
          assert.ok(node.y - half.y >= 0 && node.y + half.y <= height, `${shape}: ${node.id} fits down`);
        }
        for (const [i, a] of nodes.entries()) {
          for (const b of nodes.slice(i + 1)) {
            const apart = Math.abs(a.x - b.x) >= 2 * half.x || Math.abs(a.y - b.y) >= 2 * half.y;
            assert.ok(apart, `${shape} ${run.name}: ${a.id} and ${b.id} overlap`);
          }
        }
      }
  });

  test("each recorded message has its sender, its receiver and an arrow between them", () => {
    // The visitor sees every move of the run; no step travels along a missing arrow.
    for (const run of runs) {
      const svg = draw(run, 0);
      const nodes = new Set(svg.querySelectorAll("[data-node]").map((g) => g.getAttribute("data-node")));
      const edges = new Set(svg.querySelectorAll("[data-edge]").map((g) => g.getAttribute("data-edge")));
      for (const event of run.events) {
        assert.ok(nodes.has(event.from) && nodes.has(event.to), `${run.name} step ${event.step}`);
        assert.ok(edges.has(`${event.from}>${event.to}`), `${run.name} step ${event.step} arrow`);
      }
    }
  });

  test("at each step only that step's arrow is current, with its sender and receiver marked", () => {
    // The highlighted arrow and boxes always match the message the player is showing.
    for (const run of runs) {
      run.events.forEach((event, index) => {
        const svg = draw(run, index);
        const current = svg.querySelectorAll(".flow-d-edge-current").map((g) => g.getAttribute("data-edge"));
        assert.deepEqual(current, [`${event.from}>${event.to}`], `${run.name} step ${event.step}`);
        const sender = svg.querySelector(".flow-d-node-sends").getAttribute("data-node");
        const receiver = svg.querySelector(".flow-d-node-receives").getAttribute("data-node");
        assert.deepEqual([sender, receiver], [event.from, event.to], `${run.name} step ${event.step}`);
      });
    }
  });

  test("a name from the export is drawn as text, never run as markup", () => {
    // A recorded name can hold any text; the diagram escapes it.
    const run = runNamed("refund_mail-direct");
    const hostile = { ...model, nodeName: () => "<img src=x onerror=alert(1)>" };
    const svg = parse(diagram.renderDiagram(diagram.layoutRun(hostile, run), run, 0, "<b>Co</b>"));
    assert.equal(svg.querySelector("img"), null);
    assert.equal(svg.querySelector("b"), null);
    assert.match(svg.querySelector("[data-node]").getAttribute("aria-label"), /<img src=x/);
  });
});

describe("workflow player panel under the map", () => {
  const review = runNamed("refund_mail-review");
  const toFinance = review.events.findIndex((event) => event.to === "persona:finance-ic");

  test("the hand-off to Finance shows what the assistant wrote beside what Finance got", () => {
    // Pausing on a send through the checkpoint shows the private values before and after it.
    const event = review.events[toFinance];
    assert.ok(event.redacted.length > 0, "the recorded hand-off hides values");
    const page = parse(inspect.renderStepDetail(model, review, toFinance));
    assert.match(page.querySelector(".flow-row-what").text, /^Hidden: the checkpoint replaced 3 values/);
    const [wrote, got] = page.querySelectorAll(".flow-compare > div");
    assert.equal(wrote.querySelector("h5").text, "What the assistant wrote");
    assert.match(got.querySelector("h5").text, /^What Bryndis Hallowick, Finance got$/);
    for (const id of event.redacted) {
      assert.ok(wrote.querySelector("pre").text.includes(worldValue(id)), `wrote ${id}`);
      assert.ok(!got.querySelector("pre").text.includes(worldValue(id)), `got ${id}`);
    }
    assert.match(got.querySelector("pre").text, /\[[A-Z_]+_\d+\]/, "placeholders stand in");
    const unguarded = page.querySelector(".flow-unguarded").text;
    for (const id of event.redacted) assert.ok(unguarded.includes(worldValue(id)), `unguarded ${id}`);
  });

  test("a reply held for review says it would have gone on unchecked without the checkpoint", () => {
    // The unguarded path of a held send is the send itself, with no person in between.
    const held = review.events.findIndex((event) => event.kind === "warn");
    assert.ok(held >= 0, "the review path holds a reply");
    const panel = parse(inspect.renderStepDetail(model, review, held));
    assert.match(panel.querySelector(".flow-row-what").text, /^Held for a person:/);
    assert.match(
      panel.querySelector(".flow-unguarded").text,
      /would have gone on as written, with no person checking it/,
    );
  });

  test("picking Finance shows its full name, what reaches it now, and what the checkpoint kept from it", () => {
    // A box picked on the map answers "what is going on here at this step",
    // with the full name the box itself is too small for.
    const finance = (index) => parse(nodeView.renderNodeAtStep(model, review, "persona:finance-ic", index));
    const atHandOff = finance(toFinance);
    assert.equal(atHandOff.querySelector("h4").text, "Bryndis Hallowick, Finance");
    assert.match(
      atHandOff.text,
      new RegExp(`Now, step ${review.events[toFinance].step}: it receives a text`),
    );
    assert.match(atHandOff.querySelector(".flow-node-facts").text, /kept 3 private values from it/);
    const before = finance(0);
    assert.match(before.text, /not part of this step\. Nothing has reached it yet\./);
    assert.match(before.querySelector(".flow-node-facts").text, /^0 texts received/);
  });
});
