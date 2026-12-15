/**
 * The company workflow player page: an animated diagram of the made-up
 * company, where each message of a recorded run travels along its arrow.
 * The visitor plays, pauses or steps through a path, and clicks the message,
 * a node or an arrow to inspect it. The runs are a JSON file of this site,
 * loaded as a module; nothing else is loaded and no AI model is called.
 */
import { readExport } from "./data.js";
import { layoutRun, renderDiagram } from "./diagram.js";
import { renderNodeAtStep, renderStepDetail } from "./inspect.js";
import { renderBrief, renderStrip, statusText } from "./view.js";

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
  const strip = find("[data-strip]");
  const focusPanel = find("[data-focus]");
  // The wide drawing on a desktop, the tall one on a phone.
  const narrow = window.matchMedia("(max-width: 40rem)");
  const shape = () => (narrow.matches ? "tall" : "wide");
  const state = {
    scenario: model.scenarios[0],
    run: undefined,
    layout: undefined,
    index: 0,
    focusNode: undefined,
  };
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

  /** Shows what is going on at a node picked on the map; it stays picked as the replay moves. */
  function focusNode(nodeId) {
    state.focusNode = state.focusNode === nodeId ? undefined : nodeId;
    show(state.index);
    find("[data-focus] h4")?.scrollIntoView({ block: "nearest" });
  }

  /** The panel under the map: the picked node at this step, or else the step itself. */
  function drawFocus() {
    if (state.focusNode) {
      find("[data-focus-title]").textContent = "At this node";
      focusPanel.innerHTML = renderNodeAtStep(model, state.run, state.focusNode, state.index);
      diagram.querySelector(`[data-node="${CSS.escape(state.focusNode)}"]`)?.classList.add("flow-d-selected");
    } else {
      find("[data-focus-title]").textContent = "This step";
      focusPanel.innerHTML = renderStepDetail(model, state.run, state.index, { compact: true });
    }
  }

  /** Scrolls the step line, not the page, so the current step is in view. */
  function revealCurrentStep() {
    const current = strip.querySelector("[aria-current]");
    if (!current) return;
    const box = current.getBoundingClientRect();
    const frame = strip.getBoundingClientRect();
    const left = strip.scrollLeft + box.left - frame.left - frame.width / 2 + box.width / 2;
    strip.scrollTo({ left, behavior: reducedMotion() ? "auto" : "smooth" });
  }

  function show(index, { animate = false } = {}) {
    const { run } = state;
    state.index = Math.max(0, Math.min(index, run.events.length - 1));
    slider.value = String(state.index + 1);
    drawDiagram();
    moveMessage(animate);
    drawFocus();
    const hadFocus = strip.contains(document.activeElement);
    strip.innerHTML = renderStrip(run, state.index);
    if (hadFocus) strip.querySelector("[aria-current]")?.focus({ preventScroll: true });
    revealCurrentStep();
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
    state.layout = layoutRun(model, run, shape());
    state.focusNode = undefined;
    runSelect.value = run.name;
    find("[data-brief]").innerHTML = renderBrief(model, run);
    slider.max = String(run.events.length);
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
      return;
    }
    const element = target.closest("[data-message], [data-node], [data-edge]");
    if (!element) return;
    stop();
    if (element.dataset.node) return focusNode(element.dataset.node);
    const step = element.dataset.edge
      ? (state.layout.edges
          .find(({ id }) => id === element.dataset.edge)
          .steps.find((item) => item >= state.run.events[state.index].step) ??
        state.layout.edges.find(({ id }) => id === element.dataset.edge).steps[0])
      : state.run.events[state.index].step;
    show(step - 1);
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
  // Left and right arrows move along the step line.
  strip.addEventListener("keydown", (event) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    stop();
    show(state.index + move, { animate: true });
    strip.querySelector("[aria-current]")?.focus({ preventScroll: true });
  });
  narrow.addEventListener("change", () => {
    state.layout = layoutRun(model, state.run, shape());
    show(state.index);
  });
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
