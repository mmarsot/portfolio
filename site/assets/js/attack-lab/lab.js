/**
 * The replay on the attack post: the reader picks an attack and a guard, reads
 * how often the attack worked over all recorded runs, then watches one of
 * them in the workflow player. Only recorded runs are offered. The recordings
 * are a file of this site, loaded as a module; no AI model is called.
 */
import { setUp } from "../company-flow/player.js";
import { esc } from "../company-flow/html.js";
import { guardLine, reasons, resultLine, runLabel } from "./explain.js";
import { attackChoices, guardChoices, openingRun, runsFor } from "./runs.js";
import { attackWording } from "./wording.js";

/** The pressable buttons of one row, the picked one marked. */
const buttons = (choices, name, picked) =>
  choices
    .map(({ id, name: label, hint }) => {
      const more = hint ? `<span class="attack-hint">${esc(hint)}</span>` : "";
      return `<button type="button" data-${name}="${id}" aria-pressed="${id === picked}">${esc(label)}${more}</button>`;
    })
    .join("");

/** Wires the two rows of buttons and the player inside root. */
export function setUpLab(root, bundle) {
  const find = (selector) => root.querySelector(selector);
  const lab = { mission: "M1", setting: "none" };
  lab.shown = openingRun(runsFor(bundle, lab.mission, lab.setting));

  find("[data-attacks]").innerHTML = buttons(attackChoices, "attack", lab.mission);
  find("[data-guards]").innerHTML = buttons(guardChoices, "guard", lab.setting);

  /** The count over all runs, the runs to choose from, and why the one shown ended so. */
  function renderResult(model) {
    const { mission, setting, shown } = lab;
    const offered = runsFor(bundle, mission, setting);
    const others = offered
      .map(({ run, kinds }) => {
        const pressed = run === shown.run;
        return `<button type="button" data-run="${run.name}" aria-pressed="${pressed}">${runLabel(kinds)}</button>`;
      })
      .join("");
    const guarded = guardLine(bundle, mission, setting);
    return [
      `<p class="attack-count">${esc(resultLine(bundle, mission, setting, shown.kinds))}</p>`,
      offered.length > 1
        ? `<div class="attack-runs" role="group" aria-label="Recorded run">${others}</div>`
        : "",
      `<p class="attack-why"><strong>Why:</strong> ${esc(reasons(model, mission, setting, shown))}</p>`,
      guarded ? `<p class="attack-guard-count">${esc(guarded)}</p>` : "",
    ].join("");
  }

  const player = setUp(root, bundle, {
    wording: attackWording(bundle, () => lab.setting),
    // The panel above the player says what this page chose, not what the run holds.
    brief: renderResult,
  });

  /** Shows one run in the player, and the words about it above. */
  function show() {
    const scenario = player.model.scenarios.find(({ name }) => name === lab.mission);
    const run = scenario.runs.find(({ name }) => name === lab.shown.run.name);
    player.showRun(scenario, run);
    for (const [name, picked] of [
      ["attack", lab.mission],
      ["guard", lab.setting],
    ])
      for (const button of root.querySelectorAll(`button[data-${name}]`))
        button.setAttribute("aria-pressed", String(button.dataset[name] === picked));
  }

  root.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-attack], button[data-guard], button[data-run]");
    if (!button) return;
    const { attack, guard, run } = button.dataset;
    lab.mission = attack ?? lab.mission;
    lab.setting = guard ?? lab.setting;
    const offered = runsFor(bundle, lab.mission, lab.setting);
    lab.shown = run ? offered.find((item) => item.run.name === run) : openingRun(offered);
    show();
    // The row of runs is drawn again, so the keyboard goes back to the one picked.
    if (run) find(`button[data-run="${run}"]`).focus({ preventScroll: true });
  });

  show();
}

// Runs only in a browser, so the tests can import the other modules in Node.
if (typeof document !== "undefined") {
  const root = document.getElementById("attack-replay");
  if (root) {
    root.querySelector("[data-no-script]").hidden = true;
    import("../../data/attack-lab/attacks.json", { with: { type: "json" } })
      .then(({ default: bundle }) => setUpLab(root, bundle))
      .catch(() => {
        root.querySelector("[data-load-error]").hidden = false;
      });
  }
}
