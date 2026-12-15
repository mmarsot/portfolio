/**
 * The company workflow player page: an animated diagram of the made-up
 * company, where each message of a recorded run travels along its arrow.
 * The visitor plays, pauses or steps through a path, and clicks the message,
 * a node or an arrow to inspect it. The runs are a JSON file of this site,
 * loaded as a module; nothing else is loaded and no AI model is called.
 */
import { readExport } from "./data.js";
import { layoutRun, renderDiagram } from "./diagram.js";
import { renderEdgeDetail, renderNodeDetail, renderStepDetail } from "./inspect.js";
import { markCurrentStep, renderOutcome, renderTimeline, statusText } from "./view.js";

/** Time on each step while playing, and the part of it the message spends travelling. */
const playStepMilliseconds = 2400;
const travelMilliseconds = 1100;
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function setUp(root, bundle) {
  const model = readExport(bundle);
  const find = (selector) => root.querySelector(selector);
  const scenarioSelect = find("#flow-scenario");
  const runSelect = find("#flow-run");
  const slider = find("#flow-slider");
  const playButton = find("[data-action='play']");
  const diagram = find("[data-diagram]");
  const inspector = find("[data-inspector]");
  const state = { scenario: model.scenarios[0], run: undefined, layout: undefined, index: 0 };
  let timer;
  let frame;
  let endTimer;

  const option = (value, text) =>
    Object.assign(document.createElement("option"), { value, textContent: text });
  scenarioSelect.replaceChildren(...model.scenarios.map((scenario) => option(scenario.name, scenario.title)));

  function stop() {
    clearInterval(timer);
    clearTimeout(endTimer);
    cancelAnimationFrame(frame);
    timer = undefined;
    playButton.textContent = "Play";
    playButton.setAttribute("aria-pressed", "false");
  }

  /** Moves the message along the current step's arrow, or puts it at the receiver. */
  function moveMessage(animate) {
    const event = state.run.events[state.index];
    const line = [...diagram.querySelectorAll("[data-edge]")]
      .find((edge) => edge.dataset.edge === `${event.from}>${event.to}`)
      ?.querySelector(".flow-d-edge-line");
    const message = diagram.querySelector("[data-message]");
    if (!line || !message) return;
    const length = line.getTotalLength();
    const placeAt = (share) => {
      const point = line.getPointAtLength(length * share);
      message.setAttribute("transform", `translate(${point.x} ${point.y})`);
    };
    cancelAnimationFrame(frame);
    if (!animate || reducedMotion()) return placeAt(1);
    const start = performance.now();
    const tick = (now) => {
      const share = Math.min((now - start) / travelMilliseconds, 1);
      placeAt(share);
      if (share < 1) frame = requestAnimationFrame(tick);
    };
    placeAt(0);
    frame = requestAnimationFrame(tick);
  }

  /** Redraws the diagram, keeping keyboard focus on the node or arrow that had it. */
  function drawDiagram() {
    const focused = document.activeElement?.closest?.("[data-node], [data-edge]");
    const [key, id] = focused?.dataset.node
      ? ["node", focused.dataset.node]
      : ["edge", focused?.dataset.edge];
    diagram.innerHTML = renderDiagram(state.layout, state.run, state.index, model.company);
    if (id) diagram.querySelector(`[data-${key}="${CSS.escape(id)}"]`)?.focus();
  }

  function select(selection) {
    for (const element of diagram.querySelectorAll(".flow-d-selected"))
      element.classList.remove("flow-d-selected");
    if (selection.type === "step") inspector.innerHTML = renderStepDetail(model, state.run, state.index);
    if (selection.type === "node")
      inspector.innerHTML = renderNodeDetail(model, state.run, selection.element.dataset.node);
    if (selection.type === "edge") {
      const edge = state.layout.edges.find(({ id }) => id === selection.element.dataset.edge);
      inspector.innerHTML = renderEdgeDetail(model, state.run, edge);
    }
    selection.element?.classList.add("flow-d-selected");
  }

  function show(index, { animate = false } = {}) {
    const { run } = state;
    state.index = Math.max(0, Math.min(index, run.events.length - 1));
    slider.value = String(state.index + 1);
    drawDiagram();
    moveMessage(animate);
    select({ type: "step" });
    markCurrentStep(find(".flow-timeline"), run.events[state.index].step);
    find("[data-status]").textContent = statusText(run, state.index);
    const atStart = state.index === 0;
    const atEnd = state.index === run.events.length - 1;
    for (const button of root.querySelectorAll("[data-action='first'], [data-action='back']"))
      button.disabled = atStart;
    for (const button of root.querySelectorAll("[data-action='next'], [data-action='last']"))
      button.disabled = atEnd;
    // A button disabled under the keyboard would drop focus to the page; Play stays usable.
    if (document.activeElement?.disabled) playButton.focus();
    if (atEnd && timer) endTimer = setTimeout(stop, travelMilliseconds);
  }

  function loadRun(run) {
    stop();
    state.run = run;
    state.layout = layoutRun(model, run);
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
    if (timer) return stop();
    if (state.index === state.run.events.length - 1) show(0);
    playButton.textContent = "Pause";
    playButton.setAttribute("aria-pressed", "true");
    show(state.index, { animate: true });
    timer = setInterval(() => show(state.index + 1, { animate: true }), playStepMilliseconds);
  }

  const actions = {
    first: () => show(0),
    back: () => show(state.index - 1, { animate: true }),
    next: () => show(state.index + 1, { animate: true }),
    last: () => show(state.run.events.length - 1),
    play,
  };

  /** A click on the diagram pauses the replay and opens what was clicked in the inspector. */
  function activate(target) {
    const button = target.closest("button");
    if (button?.dataset.action) return actions[button.dataset.action]();
    if (button?.dataset.step) {
      stop();
      show(Number(button.dataset.step) - 1, { animate: true });
      if (button.classList.contains("flow-step-link")) find("[data-inspector] h4")?.focus();
      return;
    }
    const element = target.closest("[data-message], [data-node], [data-edge]");
    if (!element) return;
    stop();
    const type = element.dataset.node ? "node" : element.dataset.edge ? "edge" : "step";
    select({ type, element: type === "step" ? undefined : element });
  }
  root.addEventListener("click", (event) => activate(event.target));
  diagram.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    activate(event.target);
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
