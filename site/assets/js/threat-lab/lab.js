/**
 * The Threat Lab page: the visitor picks a mission and a level, or switches
 * guards one by one, and the workflow player replays the run recorded with
 * exactly those guards. Only recorded combinations can be picked. A replay
 * watched to its end goes into a history kept in this browser only.
 */
import { setUp } from "../company-flow/player.js";
import { readExport } from "../company-flow/data.js";
import {
  canFlip,
  findRecording,
  flipGuard,
  isRecorded,
  levelOf,
  levels,
  missions,
  recordings,
} from "./ladder.js";
import { readOutcome } from "./outcome.js";
import { openHistory } from "./history.js";
import { renderGuards, renderHistory, renderLevels, renderMissions, renderOutcome } from "./lab-view.js";

/** A mission's recording to show when the mission is picked: the lowest level's, else any. */
const firstRecording = (mission) =>
  levels.map((level) => findRecording(mission, level.guards)).find(Boolean) ??
  recordings.find((recording) => recording.mission === mission);

function start(root, bundle) {
  const find = (selector) => root.querySelector(selector);
  const model = readExport(bundle);
  const lab = { mission: missions[0].id, guards: firstRecording(missions[0].id).guards };
  // The run shown, and whether its end is already in the history for this watch.
  let shown;
  let logged = false;
  let history;
  // Set once the player is wired; it reports its first run while it is being set up.
  let player;

  find("[data-lab-missions]").innerHTML = renderMissions();
  find("[data-lab-levels]").innerHTML = renderLevels();
  find("[data-lab-guards]").innerHTML = renderGuards();

  /** Ticks the inputs that match the choice, and locks every choice with no recording. */
  function syncPickers() {
    const level = levelOf(lab.guards);
    const inputs = (name) => root.querySelectorAll(`input[name="${name}"]`);
    const lock = (input, locked, why = "Not recorded yet") => {
      input.disabled = locked;
      const note = input.closest("label").querySelector("[data-locked-note]");
      note.hidden = !locked;
      note.textContent = why;
    };
    for (const input of inputs("lab-mission")) {
      input.checked = input.value === lab.mission;
      lock(input, !isRecorded(input.value));
    }
    for (const input of inputs("lab-level")) {
      const { guards } = levels.find(({ number }) => String(number) === input.value);
      input.checked = level !== undefined && String(level.number) === input.value;
      lock(input, !findRecording(lab.mission, guards));
    }
    for (const input of inputs("lab-guard")) {
      input.checked = lab.guards.includes(input.value);
      const why = `No run recorded with it ${input.checked ? "off" : "on"}`;
      lock(input, !canFlip(lab.mission, lab.guards, input.value), why);
    }
    find("[data-lab-level-name]").textContent = level ? `Level ${level.number}` : "Your own guards";
  }

  const mission = () => missions.find(({ id }) => id === lab.mission);
  const scenarioOf = (recording) => model.scenarios.find(({ name }) => name === recording.scenario);

  /** What the run shown did, read from the recording of the current choice. */
  const shownOutcome = () =>
    readOutcome(model, scenarioOf(findRecording(lab.mission, lab.guards)), shown, lab.guards, mission());

  /** The panel above the player: what the run shows. */
  function drawOutcome() {
    const canTurnOff = (layer) => canFlip(lab.mission, lab.guards, layer);
    find("[data-lab-outcome]").innerHTML = renderOutcome(shownOutcome(), shown, canTurnOff);
  }

  async function drawHistory() {
    find("[data-lab-history]").innerHTML = renderHistory(history ? await history.list() : []);
  }

  /** A replay watched to its last step goes into the history once per watch. */
  async function logReplay(run) {
    if (logged || !history || run !== shown) return;
    logged = true;
    const outcome = shownOutcome();
    await history.add({
      at: Date.now(),
      mission: mission().title,
      level: levelOf(lab.guards)?.number ?? null,
      guards: [...lab.guards],
      path: run.title,
      result: `${outcome.task.worked ? "Task worked" : "Task did not finish"}, ${outcome.leaks ? "leaks recorded" : "no leaks"}.`,
    });
    await drawHistory();
  }

  player = setUp(root, bundle, {
    onRun: (run) => {
      shown = run;
      if (player) drawOutcome();
    },
    onStart: () => {
      logged = false;
    },
    onEnd: (run) => logReplay(run).catch(() => {}),
  });

  /** Shows the recording of the current choice; the pickers allow only recorded ones. */
  function apply() {
    syncPickers();
    player.showScenario(scenarioOf(findRecording(lab.mission, lab.guards)));
  }

  root.addEventListener("change", (event) => {
    const { name, value } = event.target;
    if (name === "lab-mission") Object.assign(lab, { mission: value, guards: firstRecording(value).guards });
    else if (name === "lab-level") lab.guards = levels.find(({ number }) => String(number) === value).guards;
    else if (name === "lab-guard") lab.guards = flipGuard(lab.guards, value);
    else return;
    apply();
  });
  root.addEventListener("click", (event) => {
    const layer = event.target.closest("[data-lab-off]")?.dataset.labOff;
    if (!layer || !canFlip(lab.mission, lab.guards, layer)) return;
    lab.guards = flipGuard(lab.guards, layer);
    apply();
  });

  apply();
  find("[data-lab]").hidden = false;

  // The history lives in this browser's IndexedDB; without it the lab still replays.
  const clearButton = find("[data-lab-clear]");
  openHistory(globalThis.indexedDB)
    .then((opened) => {
      history = opened;
      clearButton.disabled = false;
      return drawHistory();
    })
    .catch(() => {
      find("[data-lab-history]").innerHTML =
        `<p class="muted">This browser keeps no history for the lab.</p>`;
    });
  clearButton.addEventListener("click", async () => {
    logged = false;
    await history?.clear();
    await drawHistory();
  });
}

// Runs only in a browser, so the tests can import the other modules in Node.
if (typeof document !== "undefined") {
  const root = document.getElementById("lab");
  if (root) {
    root.querySelector("[data-no-script]").hidden = true;
    import("../../data/company-flow/bundle.json", { with: { type: "json" } })
      .then(({ default: bundle }) => start(root, bundle))
      .catch(() => {
        root.querySelector("[data-load-error]").hidden = false;
      });
  }
}
