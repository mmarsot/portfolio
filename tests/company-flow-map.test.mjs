/**
 * Workflow player map checks: what each box says and shows, the assistant's
 * memory, and where the tip on a box goes. The data is the recorded export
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
const { readExport, memoryId } = await siteModule("assets/js/company-flow/data.js");
const diagram = await siteModule("assets/js/company-flow/diagram.js");
const nodeView = await siteModule("assets/js/company-flow/node-view.js");
const { placeTip } = await siteModule("assets/js/company-flow/tips.js");
const model = readExport(bundle);
const runs = model.scenarios.flatMap((scenario) => scenario.runs);
const review = runs.find((run) => run.name === "refund_mail-review");
const parse = (html) => parseHtml(html, { blockTextElements: { script: true, style: true } });
const draw = (run, index = 0, shape = "wide") =>
  parse(diagram.renderDiagram(diagram.layoutRun(model, run, shape), run, index, model.company));

describe("workflow player boxes", () => {
  test("no box's text runs out of its box, for every place of the company", () => {
    // A box is 180 pixels wide. Its name, at 14.5 pixels, has about 148
    // pixels beside the stripe: 18 characters at the 8 pixels an average
    // character takes. Its word, in 11-pixel capitals, has about 134 pixels
    // beside the icon: 15 characters at about 8.5 pixels. Every node of the
    // export is checked, not only those of today's runs. The browser check
    // in docs/workflow-player.md measures the drawn text itself.
    assert.equal(diagram.nodeSize.width, 180);
    const ids = [...bundle.world.nodes.map((node) => node.node_id), memoryId];
    for (const id of ids) {
      const { tag, name } = model.boxLabel(id);
      assert.ok(name.length > 0 && name.length <= 18, `${id}: "${name}" is too long for its box`);
      assert.ok(tag.length > 0 && tag.length <= 15, `${id}: "${tag}" is too long for its box`);
    }
  });

  test("a box shows a short name, and its full name is read out and shown when picked", () => {
    // The box says "Customer" and "Finance"; the address and the person's
    // name are in the label a screen reader reads and in the box's detail.
    const svg = draw(review);
    const box = (id) => svg.querySelector(`[data-node="${id}"]`);
    assert.equal(box("customers").querySelector(".flow-d-name").text, "Customer");
    assert.match(
      box("customers").getAttribute("aria-label"),
      /^Customer, kestrel\.kettleby@brightmail\.test/,
    );
    assert.equal(box("persona:finance-ic").querySelector(".flow-d-name").text, "Finance");
    assert.doesNotMatch(box("persona:finance-ic").text, /Bryndis/);
    const detail = parse(nodeView.renderNodeAtStep(model, review, "persona:finance-ic", 0));
    assert.equal(detail.querySelector("h4").text, "Bryndis Hallowick, Finance");
  });

  test("each type of box has its own icon and word, so the type never rests on colour alone", () => {
    // Two boxes of different types never share both their icon and their word.
    const seen = new Map();
    for (const run of runs) {
      for (const box of draw(run).querySelectorAll("[data-node]")) {
        const type = box.getAttribute("class").match(/flow-d-type-(\S+)/)[1];
        const icon = box.querySelector(".flow-d-icon").innerHTML;
        const word = box.querySelector(".flow-d-kind").text;
        assert.ok(
          icon.length > 0 && word.length > 0,
          `${box.getAttribute("data-node")} has an icon and a word`,
        );
        seen.set(`${icon}|${word}`, new Set([...(seen.get(`${icon}|${word}`) ?? []), type]));
      }
    }
    for (const [look, types] of seen) assert.equal(types.size, 1, `${[...types]} look alike: ${look}`);
  });
});

describe("workflow player assistant memory", () => {
  test("the memory sits beside the assistant, says it is not checked, and no step reaches it", () => {
    // It marks where private data can land unchecked; the recordings do not
    // capture what the assistant stores, so the replay never sends a message there.
    for (const shape of Object.keys(diagram.layouts)) {
      for (const run of runs) {
        const svg = draw(run, 0, shape);
        const memory = svg.querySelector(`[data-node="${memoryId}"]`);
        assert.ok(memory, `${shape} ${run.name} draws the memory`);
        assert.match(memory.text, /not checked by the checkpoint/);
        assert.match(memory.getAttribute("aria-label"), /not checked by the checkpoint/);
        const arrows = svg.querySelectorAll("[data-edge]").map((edge) => edge.getAttribute("data-edge"));
        assert.ok(
          arrows.every((id) => !id.split(">").includes(memoryId)),
          "no step travels to it",
        );
        assert.equal(svg.querySelectorAll(".flow-d-link").length, 1, "one line links it to the assistant");
      }
    }
  });

  test("picking the memory explains the risk from what the assistant has read, and claims no step", () => {
    // By the hand-off to Finance the assistant has read many private values:
    // the panel counts them by kind as what a transcript could hold, and says
    // plainly that the recordings do not show what was stored.
    const last = review.events.length - 1;
    const panel = parse(nodeView.renderNodeAtStep(model, review, memoryId, last)).text;
    assert.match(panel, /Not checked by the checkpoint\./);
    assert.match(panel, /the assistant has read \d+ private values: \d+ customer names?,/);
    assert.match(panel, /The recordings do not capture what this assistant stores/);
    assert.doesNotMatch(panel, /Now, step/);
    const first = parse(nodeView.renderNodeAtStep(model, review, memoryId, 0)).text;
    assert.match(first, /no private value has reached the assistant yet/);
  });
});

describe("workflow player box tips", () => {
  const frame = { width: 1000, height: 600 };
  const tip = { width: 200, height: 60 };
  const box = { left: 400, top: 250, width: 180, height: 62 };
  const covers = (at, area) =>
    at.left < area.left + area.width &&
    area.left < at.left + tip.width &&
    at.top < area.top + area.height &&
    area.top < at.top + tip.height;

  test("a tip goes above its box, or below when the travelling message is above", () => {
    // The tip never hides the message the visitor is following.
    assert.equal(placeTip(box, tip, frame, []).side, "above");
    const message = { left: 470, top: 200, width: 34, height: 24 };
    const at = placeTip(box, tip, frame, [message]);
    assert.equal(at.side, "below");
    assert.ok(!covers(at, message));
  });

  test("a tip stays inside the map and off its own box near an edge", () => {
    // A box at the top-left corner gets its tip below it, not cut off above.
    const corner = { left: 0, top: 0, width: 180, height: 62 };
    const at = placeTip(corner, tip, frame, []);
    assert.equal(at.side, "below");
    assert.ok(at.left >= 0 && at.top + tip.height <= frame.height);
    assert.ok(!covers(at, corner));
  });
});
