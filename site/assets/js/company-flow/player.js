/**
 * The company workflow player page: a step line above a map of the made-up
 * company, where each message of a recorded run travels along its arrow. The
 * visitor plays, pauses or picks a step at one of three speeds, reads what
 * the step did in a caption above the map, and picks a box on the map to see
 * what is going on there at that step. The runs are a JSON file of this site,
 * loaded as a module; nothing else is loaded and no AI model is called.
 */
import { readExport } from "./data.js";
import { layoutRun, renderDiagram } from "./diagram.js";
import { renderStepDetail, whatHappened } from "./inspect.js";
import {
  drawStrip,
  onKeys,
  redrawKeepingFocus,
  setPlayButton,
  setSpeedButtons,
  setStepButtons,
} from "./controls.js";
import { moveMessage } from "./motion.js";
import { renderNodeAtStep, renderNodeTip } from "./node-view.js";
import { createPlayback } from "./playback.js";
import { attachTips } from "./tips.js";
import { renderBrief, renderStrip, statusText, stepTone } from "./view.js";

/** Time on each step while playing at 1×, and the part of it the message spends travelling. */
const playStepMilliseconds = 2400;
const travelMilliseconds = 1100;

/**
 * Wires the player inside root. The Threat Lab page reuses it: it leaves out
 * the scenario picker, picks the scenario itself, and is told which run is
 * shown, when it is at its first step and when its last step is reached.
 * @param {HTMLElement} root - the element holding the player's markup.
 * @param {object} bundle - the parsed bundle.json.
 * @param {{ onRun?: (run: object) => void, onStart?: (run: object) => void,
 *   onEnd?: (run: object) => void, wording?: object,
 *   brief?: (model: object, run: object) => string }} [options] - `wording` and `brief`
 *   let a page say things its own way (see readExport and renderBrief).
 * @returns {{ model: object, showScenario: (scenario: object) => void,
 *   showRun: (scenario: object, run: object) => void }}
 */
export function setUp(root, bundle, options = {}) {
  const { onRun = () => {}, onStart = () => {}, onEnd = () => {}, brief = renderBrief } = options;
  const model = readExport(bundle, options.wording);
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
  // The scenario and path shown, its layout, the current step, and the box picked on the map.
  const state = { scenario: model.scenarios[0], index: 0 };
  let cancelGlide = () => {};

  // The speed buttons rebuild the clock at another pace, keeping it playing if it was.
  let speed = 1;
  const makePlayback = () =>
    createPlayback({
      stepMilliseconds: playStepMilliseconds / speed,
      travelMilliseconds: travelMilliseconds / speed,
      advance: () => show(state.index + 1, { animate: true }),
      onChange: (playing) => setPlayButton(playButton, playing),
    });
  let playback = makePlayback();
  setSpeedButtons(root, (picked) => {
    const wasPlaying = playback.playing();
    playback.stop();
    speed = picked;
    playback = makePlayback();
    if (wasPlaying) playback.play();
  });
  const tips = attachTips(find("[data-diagram-holder]"), find("[data-tip]"), {
    describe: (nodeId) => renderNodeTip(model, state.run, nodeId),
    keepClear: () => [...diagram.querySelectorAll("[data-message], .flow-d-edge-current")],
  });

  const option = (value, text) =>
    Object.assign(document.createElement("option"), { value, textContent: text });
  scenarioSelect?.replaceChildren(
    ...model.scenarios.map((scenario) => option(scenario.name, scenario.title)),
  );

  /** The panel under the map: the picked box at this step, or else the step itself. */
  function drawFocus() {
    if (state.focusNode) {
      find("[data-focus-title]").textContent = "At this box";
      focusPanel.innerHTML = renderNodeAtStep(model, state.run, state.focusNode, state.index);
      diagram.querySelector(`[data-node="${CSS.escape(state.focusNode)}"]`)?.classList.add("flow-d-selected");
    } else {
      find("[data-focus-title]").textContent = "This step";
      focusPanel.innerHTML = renderStepDetail(model, state.run, state.index);
    }
  }

  function show(index, { animate = false } = {}) {
    const { run } = state;
    const from = state.index;
    state.index = Math.max(0, Math.min(index, run.events.length - 1));
    const event = run.events[state.index];
    slider.value = String(state.index + 1);
    redrawKeepingFocus(
      diagram,
      renderDiagram(state.layout, run, state.index, model.company, model.wording.stepName),
    );
    cancelGlide();
    cancelGlide = moveMessage(diagram, `${event.from}>${event.to}`, {
      animate,
      milliseconds: travelMilliseconds / speed,
    });
    drawFocus();
    tips.refresh();
    drawStrip(strip, renderStrip(run, state.index, model.wording.stepName));
    find("[data-status]").textContent = statusText(run, state.index, model.wording.stepName);
    // The step's sentence sits right above the map, tinted by what the checkpoint did.
    find("[data-caption]").innerHTML = whatHappened(model, event);
    find("[data-caption-box]").dataset.tone = stepTone(event);
    find("[data-count]").textContent = `${state.index + 1} / ${run.events.length}`;
    const atEnd = state.index === run.events.length - 1;
    setStepButtons(root, { atStart: state.index === 0, atEnd });
    playback.arrived(atEnd);
    if (state.index === 0) onStart(run);
    // A redraw of the last step, such as picking a box there, does not reach it again.
    if (atEnd && state.index !== from) onEnd(run);
  }

  /** Any pick or move of the visitor stops the replay where it is. */
  const pause = () => playback.stop();

  function loadRun(run) {
    pause();
    tips.hide();
    state.run = run;
    state.layout = layoutRun(model, run, shape());
    state.focusNode = undefined;
    if (runSelect) runSelect.value = run.name;
    find("[data-brief]").innerHTML = brief(model, run);
    slider.max = String(run.events.length);
    onRun(run);
    show(0);
  }

  function loadScenario(scenario, run = scenario.runs[0]) {
    state.scenario = scenario;
    if (scenarioSelect) scenarioSelect.value = scenario.name;
    runSelect?.replaceChildren(...scenario.runs.map((item) => option(item.name, item.title)));
    const description = find("[data-scenario-description]");
    if (description)
      description.textContent = `${scenario.description} The assistant acts for ${model.person(scenario.acting_user)}, at ${model.company}.`;
    loadRun(run);
  }

  function play() {
    if (playback.playing()) return pause();
    if (state.index === state.run.events.length - 1) show(0);
    playback.play();
    show(state.index, { animate: true });
  }

  const actions = {
    first: () => show(0),
    back: () => show(state.index - 1, { animate: true }),
    next: () => show(state.index + 1, { animate: true }),
    last: () => show(state.run.events.length - 1),
    play,
  };

  /** Picks a box: the panel follows it from step to step until it is picked again. */
  function pickNode(nodeId) {
    state.focusNode = state.focusNode === nodeId ? undefined : nodeId;
    show(state.index);
  }

  /** A click on a step, a box, an arrow or the message pauses the replay and shows what was clicked. */
  function activate(target) {
    const button = target.closest("button");
    if (button?.dataset.action) return actions[button.dataset.action]();
    if (button?.dataset.step) {
      pause();
      return show(Number(button.dataset.step) - 1, { animate: true });
    }
    const element = target.closest("[data-message], [data-node], [data-edge]");
    if (!element) return;
    pause();
    if (element.dataset.node) return pickNode(element.dataset.node);
    // An arrow shows its next step from here, or its first; the message shows the current step.
    const steps = state.layout.edges.find(({ id }) => id === element.dataset.edge)?.steps;
    const now = state.run.events[state.index].step;
    show((steps ? (steps.find((step) => step >= now) ?? steps[0]) : now) - 1);
  }

  root.addEventListener("click", (event) => activate(event.target));
  onKeys(diagram, ["Enter", " "], (event) => activate(event.target));
  scenarioSelect?.addEventListener("change", () =>
    loadScenario(model.scenarios.find(({ name }) => name === scenarioSelect.value)),
  );
  runSelect?.addEventListener("change", () =>
    loadRun(state.scenario.runs.find(({ name }) => name === runSelect.value)),
  );
  // Left and right arrows move along the step line.
  onKeys(strip, ["ArrowLeft", "ArrowRight"], (event) => {
    pause();
    show(state.index + (event.key === "ArrowLeft" ? -1 : 1), { animate: true });
    strip.querySelector("[aria-current]")?.focus({ preventScroll: true });
  });
  narrow.addEventListener("change", () => {
    state.layout = layoutRun(model, state.run, shape());
    show(state.index);
  });
  slider.addEventListener("input", () => {
    pause();
    show(Number(slider.value) - 1);
  });

  loadScenario(state.scenario);
  find("[data-player]").hidden = false;
  return { model, showScenario: (scenario) => loadScenario(scenario), showRun: loadScenario };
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
