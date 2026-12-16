/**
 * Workflow player page checks: visitors reach the player from the Insusty
 * page, see a note instead of dead controls without JavaScript, and the page
 * loads nothing but files of this site: the replay calls no AI model.
 */
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { isExternal, listReferences, readPage, resolveToFile, siteRoot } from "./site-files.mjs";

const pagePath = "projects/insusty-privacy-coach/company-flow/index.html";
const bundleFile = "assets/data/company-flow/bundle.json";

describe("workflow player page", () => {
  const page = readPage(pagePath);

  test("the Insusty project page links to the player", () => {
    // Visitors reach the player from the project it demonstrates.
    const links = listReferences(readPage("projects/insusty-privacy-coach/index.html"))
      .filter(({ tag }) => tag === "a")
      .map(({ url }) => resolveToFile("projects/insusty-privacy-coach/index.html", url.split("#")[0]));
    assert.ok(links.includes(pagePath));
  });

  test("without JavaScript the player stays hidden and a note says why", () => {
    // A visitor with scripts off sees an explanation, not controls that do nothing.
    const player = page.getElementById("player");
    assert.ok(player.querySelector("[data-player]")?.hasAttribute("hidden"));
    const note = player.querySelector("[data-no-script]");
    assert.ok(note && !note.hasAttribute("hidden"));
  });

  test("every replay control has a name a screen reader can say", () => {
    // The transport buttons show icons only, so each needs a name; the speed
    // buttons say which one is on, and exactly one is on at the start.
    const player = page.getElementById("player");
    for (const action of ["first", "back", "play", "next", "last"]) {
      const button = player.querySelector(`[data-action="${action}"]`);
      assert.ok(button?.getAttribute("aria-label"), `${action} has a name`);
    }
    const speeds = player.querySelectorAll("[data-speed]");
    assert.ok(speeds.length > 1, "there is a choice of speeds");
    assert.deepEqual(
      speeds.filter((button) => button.getAttribute("aria-pressed") === "true").map((b) => b.text.trim()),
      ["1×"],
    );
  });

  test("the step's sentence and the controls come before the map", () => {
    // A visitor reads what the step did right above the map, with the
    // controls in reach, instead of scrolling under the map to find it.
    const player = page.getElementById("player");
    const order = player
      .querySelectorAll(".flow-controls, [data-caption], [data-diagram]")
      .map((element) => element.getAttribute("class")?.split(" ")[0] ?? "");
    assert.deepEqual(order, ["flow-controls", "flow-caption-text", "flow-diagram-frame"]);
  });

  test("the page loads only files of this site, its recorded runs included", async () => {
    // The replay calls no model and sends nothing: every file the page
    // references is a file of the site, and playing every path of the recorded
    // runs opens no connection.
    const loaded = listReferences(page)
      .filter(({ tag, attribute }) => !(tag === "a" && attribute === "href"))
      .map(({ url }) => {
        assert.ok(!isExternal(url), `${url} is external`);
        return resolveToFile(pagePath, url);
      });
    const missing = loaded.filter((file) => file === null || !existsSync(path.join(siteRoot, file)));
    assert.deepEqual(missing, []);

    const calls = [];
    const networkApis = ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "Worker"];
    const originals = new Map(networkApis.map((name) => [name, globalThis[name]]));
    const originalBeacon = Object.getOwnPropertyDescriptor(globalThis.navigator ?? {}, "sendBeacon");
    const stub = (name) =>
      function () {
        calls.push(name);
        throw new Error(`${name} used`);
      };
    for (const name of networkApis) globalThis[name] = stub(name);
    if (globalThis.navigator) {
      Object.defineProperty(globalThis.navigator, "sendBeacon", {
        value: stub("sendBeacon"),
        configurable: true,
        writable: true,
      });
    }
    try {
      const load = (file) => import(pathToFileURL(path.join(siteRoot, file)).href);
      await load("assets/js/company-flow/player.js");
      const { readExport } = await load("assets/js/company-flow/data.js");
      const view = await load("assets/js/company-flow/view.js");
      const inspect = await load("assets/js/company-flow/inspect.js");
      const nodeView = await load("assets/js/company-flow/node-view.js");
      const diagram = await load("assets/js/company-flow/diagram.js");
      const { default: bundle } = await import(pathToFileURL(path.join(siteRoot, bundleFile)).href, {
        with: { type: "json" },
      });
      const model = readExport(bundle);
      let steps = 0;
      for (const scenario of model.scenarios) {
        for (const run of scenario.runs) {
          view.renderBrief(model, run);
          const layout = diagram.layoutRun(model, run);
          for (const node of layout.nodes) nodeView.renderNodeTip(model, run, node.id);
          run.events.forEach((_, index) => {
            view.renderStrip(run, index);
            inspect.renderStepDetail(model, run, index);
            diagram.renderDiagram(layout, run, index, model.company);
            for (const node of layout.nodes) nodeView.renderNodeAtStep(model, run, node.id, index);
            steps += 1;
          });
        }
      }
      assert.ok(steps > 0, "the recorded runs were replayed");
    } finally {
      for (const [name, original] of originals) {
        if (original === undefined) delete globalThis[name];
        else globalThis[name] = original;
      }
      if (globalThis.navigator) {
        if (originalBeacon) Object.defineProperty(globalThis.navigator, "sendBeacon", originalBeacon);
        else delete globalThis.navigator.sendBeacon;
      }
    }
    assert.deepEqual(calls, [], "replaying opens no connection");
  });
});
