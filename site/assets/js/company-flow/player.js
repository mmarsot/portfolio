/**
 * The company workflow player page: pick a scenario and a path, then step
 * through or play its recorded run. The runs are the workbench's static
 * export, a JSON file of this site loaded as a module; nothing else is
 * loaded and no AI model is called. The views come from view.js.
 */
import { readExport } from "./data.js";
import { renderOutcome, renderStep, renderTimeline, statusText } from "./view.js";

/** Time on each step while playing: long enough to read the route and the outcome. */
const playStepMilliseconds = 2000;

function setUp(root, bundle) {
  const model = readExport(bundle);
  const find = (selector) => root.querySelector(selector);
  const scenarioSelect = find("#flow-scenario");
  const runSelect = find("#flow-run");
  const slider = find("#flow-slider");
  const playButton = find("[data-action='play']");
  const state = { scenario: model.scenarios[0], run: model.scenarios[0].runs[0], index: 0, timer: undefined };

  const option = (value, text) =>
    Object.assign(document.createElement("option"), { value, textContent: text });
  scenarioSelect.replaceChildren(...model.scenarios.map((scenario) => option(scenario.name, scenario.title)));

  function stop() {
    clearInterval(state.timer);
    state.timer = undefined;
    playButton.textContent = "Play";
  }

  function show(index) {
    const { run } = state;
    state.index = Math.max(0, Math.min(index, run.events.length - 1));
    slider.value = String(state.index + 1);
    find("[data-step-view]").innerHTML = renderStep(model, run, state.index);
    markCurrentStep(run.events[state.index].step);
    find("[data-status]").textContent = statusText(run, state.index);
    const atStart = state.index === 0;
    const atEnd = state.index === run.events.length - 1;
    for (const button of root.querySelectorAll("[data-action='first'], [data-action='back']"))
      button.disabled = atStart;
    for (const button of root.querySelectorAll("[data-action='next'], [data-action='last']"))
      button.disabled = atEnd;
    // A button disabled under the keyboard would drop focus to the page; Play stays usable.
    if (document.activeElement?.disabled) playButton.focus();
    if (atEnd) stop();
  }

  /**
   * Moves the step list's current mark and keeps it in view inside the list.
   * The list is drawn once per run, so a button that has focus keeps it.
   */
  function markCurrentStep(step) {
    const list = find(".flow-timeline");
    for (const button of list.querySelectorAll("[aria-current]")) button.removeAttribute("aria-current");
    const current = list.querySelector(`[data-step="${step}"]`);
    current.setAttribute("aria-current", "step");
    const top = current.offsetTop;
    if (top < list.scrollTop || top + current.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = top - list.clientHeight / 3;
    }
  }

  function loadRun(run) {
    stop();
    state.run = run;
    runSelect.value = run.name;
    find("[data-run-summary]").textContent = run.summary;
    find("[data-outcome]").innerHTML = renderOutcome(model, run);
    slider.max = String(run.events.length);
    find("[data-timeline]").innerHTML = renderTimeline(model, run, 0);
    show(0);
  }

  function loadScenario(scenario) {
    state.scenario = scenario;
    scenarioSelect.value = scenario.name;
    runSelect.replaceChildren(...scenario.runs.map((run) => option(run.name, run.title)));
    find("[data-scenario-description]").textContent =
      `${scenario.description} The assistant acts for ${model.person(scenario.acting_user)}, at ${model.company}.`;
    loadRun(scenario.runs[0]);
  }

  function play() {
    if (state.timer) return stop();
    if (state.index === state.run.events.length - 1) show(0);
    playButton.textContent = "Pause";
    state.timer = setInterval(() => show(state.index + 1), playStepMilliseconds);
  }

  const actions = {
    first: () => show(0),
    back: () => show(state.index - 1),
    next: () => show(state.index + 1),
    last: () => show(state.run.events.length - 1),
    play,
  };
  root.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.action) actions[button.dataset.action]();
    if (button.dataset.step) {
      stop();
      show(Number(button.dataset.step) - 1);
      // A step link in the run's record moves focus to the step it shows, so a
      // keyboard user lands on what changed; the step list keeps its focus.
      if (button.classList.contains("flow-step-link")) find("[data-step-view] h4")?.focus();
    }
  });
  scenarioSelect.addEventListener("change", () =>
    loadScenario(model.scenarios.find(({ name }) => name === scenarioSelect.value)),
  );
  runSelect.addEventListener("change", () =>
    loadRun(state.scenario.runs.find(({ name }) => name === runSelect.value)),
  );
  slider.addEventListener("input", () => {
    stop();
    show(Number(slider.value) - 1);
  });

  loadScenario(state.scenario);
  find("[data-player]").hidden = false;
}

// Runs only in a browser, so the tests can import the other modules in Node.
if (typeof document !== "undefined") {
  const root = document.getElementById("player");
  if (root) {
    root.querySelector("[data-no-script]").hidden = true;
    import("../../data/company-flow/bundle.json", { with: { type: "json" } })
      .then(({ default: bundle }) => setUp(root, bundle))
      .catch(() => {
        root.querySelector("[data-load-error]").hidden = false;
      });
  }
}
