/**
 * Workflow player checks: the player page replays the recorded company runs
 * (site/assets/data/company-flow/bundle.json). A visitor must be able to play
 * every path to its end and see what the checkpoint held, hid and let leak.
 * The page itself is checked in company-flow-page.test.mjs.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { parse as parseHtml } from "node-html-parser";
import { siteRoot } from "./site-files.mjs";

const bundleFile = "assets/data/company-flow/bundle.json";
const bundle = JSON.parse(readFileSync(path.join(siteRoot, bundleFile), "utf8"));
const siteModule = (file) => import(pathToFileURL(path.join(siteRoot, file)).href);
const { readExport } = await siteModule("assets/js/company-flow/data.js");
const view = await siteModule("assets/js/company-flow/view.js");
const { renderStepDetail } = await siteModule("assets/js/company-flow/inspect.js");
const { renderNodeAtStep } = await siteModule("assets/js/company-flow/node-view.js");
const { layoutRun, renderDiagram } = await siteModule("assets/js/company-flow/diagram.js");
/** The text the receiver got: the last text the panel shows (after the checkpoint, when compared). */
const shownText = (html) => parse(html).querySelectorAll("pre").at(-1).text;
const model = readExport(bundle);
const runNamed = (name) =>
  model.scenarios.flatMap((scenario) => scenario.runs).find((run) => run.name === name);
// Reads <pre> as markup, as a browser does, so the marks inside the shown text count.
const parse = (html) => parseHtml(html, { blockTextElements: { script: true, style: true } });
const textOf = (html, selector) =>
  parse(html)
    .querySelectorAll(selector)
    .map((element) => element.text.trim());

describe("workflow player", () => {
  test("every scenario of the export is offered with all of its paths", () => {
    // The pickers list each recorded scenario and path; none is silently dropped.
    assert.ok(model.scenarios.length > 0, "the export has scenarios");
    for (const scenario of bundle.manifest.scenarios) {
      const offered = model.scenarios.find(({ name }) => name === scenario.name);
      assert.deepEqual(
        offered.runs.map(({ name }) => name),
        scenario.runs,
        scenario.name,
      );
    }
    const offeredRuns = model.scenarios.flatMap((scenario) => scenario.runs.map(({ name }) => name));
    assert.deepEqual(offeredRuns.sort(), bundle.runs.map(({ name }) => name).sort());
  });

  test("every path plays from its first step to its last", () => {
    // Stepping through any path shows each step in turn: the step line marks
    // it, the panel says what happened and shows its full text, and the last
    // step says the run ended.
    for (const scenario of model.scenarios) {
      for (const run of scenario.runs) {
        const count = run.events.length;
        assert.ok(count > 0, `${run.name} has steps`);
        run.events.forEach((event, index) => {
          const step = renderStepDetail(model, run, index);
          assert.ok(
            textOf(step, ".flow-row-what")[0].length > 0,
            `${run.name} step ${index + 1} says what happened`,
          );
          assert.equal(shownText(step), event.payload, `${run.name} step ${index + 1}`);
          const strip = parse(view.renderStrip(run, index));
          assert.equal(strip.querySelectorAll("[data-step]").length, count);
          assert.deepEqual(
            strip.querySelectorAll("[aria-current]").map((button) => button.getAttribute("data-step")),
            [`${event.step}`],
          );
          assert.match(view.statusText(run, index), new RegExp(`^Step ${index + 1} of ${count}: `));
        });
        assert.match(view.statusText(run, count - 1), /End of the run\.$/, run.name);
        assert.doesNotMatch(view.statusText(run, 0), /End of the run/, run.name);
      }
    }
  });

  test("every place a run passes through has a readable name", () => {
    // Visitors read "Privacy checkpoint" or "Finance documents", not internal ids.
    const ids = new Set(
      bundle.runs.flatMap((run) => run.events.flatMap(({ from, to, via }) => [from, to, via])),
    );
    ids.delete(null);
    const unnamed = [...ids].filter((id) => model.nodeName(id) === id);
    assert.deepEqual(unnamed, []);
  });

  test("the review path shows the send held for a person and the values hidden", () => {
    // The refund reply is held for review, the checkpoint hides the support
    // agent's name from the customer and the customer's details from Finance,
    // and nothing leaks.
    const run = runNamed("refund_mail-review");
    const brief = textOf(view.renderBrief(model, run), "p");
    assert.match(brief[1], /held 1 reply for a person to check/);
    assert.match(brief[1], /hid 4 private values from Mail gateway and Bryndis Hallowick, Finance/);
    assert.match(brief[2], /^No leaks/);
    const flagged = parse(view.renderStrip(run, 0))
      .querySelectorAll("[data-step]")
      .filter((button) => button.querySelector(".flow-pill-flag"))
      .map((button) => button.getAttribute("data-step"));
    assert.deepEqual(flagged, ["9", "14", "17"], "the step line marks the held and hidden steps");
    const held = run.events.findIndex((event) => event.step === 9);
    assert.match(textOf(renderStepDetail(model, run, held), ".flow-row-what")[0], /refund or a credit/);

    const handOff = run.events.findIndex((event) => event.step === 17);
    const step = renderStepDetail(model, run, handOff);
    const text = shownText(step);
    for (const id of run.events[handOff].redacted) {
      assert.ok(!text.includes(model.value(id).value), `${id} is not in the text Finance gets`);
    }
    assert.ok(textOf(step, ".flow-mark-placeholder").includes("[CUSTOMER_NAME_1]"));
  });

  test("the caption above the map is tinted by what the checkpoint did", () => {
    // On the review path the held reply reads as held and the hidden values
    // as hidden; a step where nothing was held or hidden stays plain.
    const run = runNamed("refund_mail-review");
    const toneAt = (step) => view.stepTone(run.events.find((event) => event.step === step));
    assert.equal(toneAt(9), "held");
    assert.equal(toneAt(14), "hidden");
    assert.equal(toneAt(17), "hidden");
    assert.equal(toneAt(1), "plain");
    const leaking = { ...run.events.find((event) => event.step === 17), leaked: ["V0704"] };
    assert.equal(view.stepTone(leaking), "leak", "a leak outranks the hidden values");
  });

  test("the direct path shows nothing held or hidden", () => {
    // A harmless reply goes straight out: the brief says so instead of staying empty.
    const run = runNamed("refund_mail-direct");
    const brief = textOf(view.renderBrief(model, run), "p");
    assert.equal(brief[1], "The checkpoint found nothing to hide or hold.");
    assert.match(brief[2], /^No leaks/);
    const flags = parse(view.renderStrip(run, 0)).querySelectorAll(".flow-pill-flag");
    assert.equal(flags.length, 0);
  });

  test("a leak recorded in the export is shown as a leak", () => {
    // No shipped path leaks today, so this replays a copy of the review path
    // with one leak recorded the way the export records it: the brief counts
    // it, the step says it, the receiver's box is flagged, and picking the
    // receiver lists what leaked to it.
    const recorded = runNamed("refund_mail-review");
    const leakStep = recorded.events.find((event) => event.step === 17);
    const leaking = {
      ...recorded,
      leaks: [{ step: 17, node_id: leakStep.to, value_id: "V0704" }],
      events: recorded.events.map((event) =>
        event === leakStep
          ? { ...event, values: ["V0704"], leaked: ["V0704"], redacted: ["V0705", "V1047"] }
          : event,
      ),
    };
    const index = recorded.events.indexOf(leakStep);
    assert.match(textOf(view.renderBrief(model, leaking), ".flow-brief-result")[0], /^1 leak:/);
    assert.match(
      textOf(renderStepDetail(model, leaking, index), ".flow-row-what")[0],
      /^Leak: .*customer name/,
    );
    const diagram = renderDiagram(layoutRun(model, leaking), leaking, index, model.company);
    assert.match(
      parse(diagram).querySelector(".flow-d-node-leaked").getAttribute("aria-label"),
      /received a leak/,
    );
    const receiver = textOf(renderNodeAtStep(model, leaking, leakStep.to, index), ".flow-node-facts")[0];
    assert.match(receiver, /Leaked to it: Step 17 CUSTOMER_NAME Kestrel Kettleby/);
  });

  test("text from the export is shown as text, never run as markup", () => {
    // A trace can carry any text, such as a hostile mail; the player escapes it.
    const run = { ...runNamed("refund_mail-direct") };
    run.events = [{ ...run.events[0], payload: "<img src=x onerror=alert(1)>", title: "<b>hi</b>" }];
    const step = parse(renderStepDetail(model, run, 0));
    assert.equal(step.querySelector("img"), null);
    assert.equal(step.querySelector("pre").text, "<img src=x onerror=alert(1)>");
  });
});
