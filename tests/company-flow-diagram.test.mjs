/**
 * Workflow player diagram checks: the company diagram a visitor watches and
 * the inspector they open by pausing and clicking a message, a person or
 * system, or an arrow. The data is the recorded export
 * (site/assets/data/company-flow/bundle.json).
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
    // A box cut off at the edge or hidden under another can't be read or clicked.
    const { width, height } = diagram.viewBox;
    const half = { x: diagram.nodeSize.width / 2, y: diagram.nodeSize.height / 2 };
    for (const run of runs) {
      const { nodes } = diagram.layoutRun(model, run);
      for (const node of nodes) {
        assert.ok(node.x - half.x >= 0 && node.x + half.x <= width, `${node.id} fits across`);
        assert.ok(node.y - half.y >= 0 && node.y + half.y <= height, `${node.id} fits down`);
      }
      for (const [i, a] of nodes.entries()) {
        for (const b of nodes.slice(i + 1)) {
          const apart = Math.abs(a.x - b.x) >= 2 * half.x || Math.abs(a.y - b.y) >= 2 * half.y;
          assert.ok(apart, `${run.name}: ${a.id} and ${b.id} overlap`);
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
    assert.match(svg.querySelector("[data-node] title").text, /<img src=x/);
  });
});

describe("workflow player inspector", () => {
  const review = runNamed("refund_mail-review");
  const toFinance = review.events.findIndex((event) => event.to === "persona:finance-ic");

  test("the hand-off to Finance shows what the assistant wrote beside what Finance got", () => {
    // Pausing on a send through the checkpoint shows the private values before and after it.
    const event = review.events[toFinance];
    assert.ok(event.redacted.length > 0, "the recorded hand-off hides values");
    const page = parse(inspect.renderStepDetail(model, review, toFinance));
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
    const unguarded = parse(inspect.renderStepDetail(model, review, held)).querySelector(".flow-unguarded");
    assert.match(unguarded.text, /would have gone on as written, with no person checking it/);
  });

  test("clicking Finance lists the message it received, and an arrow lists every message on it", () => {
    // The node and arrow inspectors answer "what reached here" from the whole run.
    const finance = parse(inspect.renderNodeDetail(model, review, "persona:finance-ic"));
    assert.equal(finance.querySelector("h4").text, "Bryndis Hallowick, Finance");
    const received = finance.querySelectorAll("ul")[0].querySelectorAll("[data-step]");
    assert.deepEqual(
      received.map((button) => Number(button.getAttribute("data-step"))),
      [review.events[toFinance].step],
    );
    for (const edge of diagram.layoutRun(model, review).edges) {
      const listed = parse(inspect.renderEdgeDetail(model, review, edge))
        .querySelectorAll("[data-step]")
        .map((button) => Number(button.getAttribute("data-step")));
      const expected = review.events
        .filter((event) => `${event.from}>${event.to}` === edge.id)
        .map((event) => event.step);
      assert.deepEqual(listed, expected, edge.id);
    }
  });
});
