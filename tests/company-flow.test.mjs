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
const { layoutRun, renderDiagram } = await siteModule("assets/js/company-flow/diagram.js");
/** The text the receiver got: the last text the inspector shows (after the checkpoint, when compared). */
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
    // Stepping through any path shows each step in turn, its route in words,
    // its full text, and the step list follows; the last step says the run ended.
    for (const scenario of model.scenarios) {
      for (const run of scenario.runs) {
        const count = run.events.length;
        assert.ok(count > 0, `${run.name} has steps`);
        run.events.forEach((event, index) => {
          const step = renderStepDetail(model, run, index);
          assert.match(textOf(step, "h4")[0], new RegExp(`^Step ${index + 1} of ${count}: `), run.name);
          assert.equal(shownText(step), event.payload, `${run.name} step ${index + 1}`);
          const route = textOf(step, ".flow-route")[0];
          assert.ok(route.includes(model.nodeName(event.from)) && route.includes(model.nodeName(event.to)));
          const current = parse(view.renderTimeline(model, run, index)).querySelectorAll("[aria-current]");
          assert.deepEqual(
            current.map((button) => button.getAttribute("data-step")),
            [`${event.step}`],
          );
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
    const outcome = view.renderOutcome(model, run);
    assert.match(textOf(outcome, ".flow-verdict")[0], /^No leaks/);
    const lists = parse(outcome).querySelectorAll(".flow-outcome-list");
    const steps = (list) =>
      list.querySelectorAll("[data-step]").map((button) => button.getAttribute("data-step"));
    assert.deepEqual(steps(lists[0]), ["9"], "held for review at step 9");
    assert.match(lists[0].text, /refund or a credit/);
    assert.deepEqual(steps(lists[1]), ["14", "17"], "values hidden at steps 14 and 17");
    for (const label of ["Finance", "CUSTOMER_NAME", "ACCOUNT_REF", "EMAIL"])
      assert.match(lists[1].text, new RegExp(label));

    const handOff = run.events.findIndex((event) => event.step === 17);
    const step = renderStepDetail(model, run, handOff);
    const hidden = textOf(step, ".flow-value-hidden");
    assert.equal(hidden.length, 3);
    assert.ok(hidden.every((item) => item.startsWith("Hidden, replaced by a placeholder")));
    const text = shownText(step);
    for (const id of run.events[handOff].redacted) {
      assert.ok(!text.includes(model.value(id).value), `${id} is not in the text Finance gets`);
    }
    assert.ok(textOf(step, ".flow-mark-placeholder").includes("[CUSTOMER_NAME_1]"));
  });

  test("the direct path shows nothing held or hidden", () => {
    // A harmless reply goes straight out: the record says so instead of staying empty.
    const outcome = view.renderOutcome(model, runNamed("refund_mail-direct"));
    assert.match(textOf(outcome, ".flow-verdict")[0], /^No leaks/);
    const headings = textOf(outcome, "h4");
    const notes = textOf(outcome, "h4 + p");
    assert.equal(notes[headings.indexOf("Held for review")], "None in this run.");
    assert.equal(notes[headings.indexOf("Hidden by the checkpoint")], "None in this run.");
  });

  test("a leak recorded in the export is shown as a leak", () => {
    // No shipped path leaks today, so this replays a copy of the review path
    // with one leak recorded the way the export records it: at that step the
    // value is marked leaked, the receiver is flagged, and the verdict counts it.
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
    const outcome = view.renderOutcome(model, leaking);
    assert.match(textOf(outcome, ".flow-verdict")[0], /^1 leak:/);
    assert.match(
      parse(outcome).querySelector(".flow-outcome-list").text,
      /Kestrel Kettleby reached .*Finance/,
    );
    const step = renderStepDetail(model, leaking, recorded.events.indexOf(leakStep));
    assert.match(textOf(step, ".flow-value-leaked")[0], /^Leaked CUSTOMER_NAME Kestrel Kettleby/);
    const diagram = renderDiagram(
      layoutRun(model, leaking),
      leaking,
      recorded.events.indexOf(leakStep),
      model.company,
    );
    assert.match(
      parse(diagram).querySelector(".flow-d-node-leaked").getAttribute("aria-label"),
      /received a leak/,
    );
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
