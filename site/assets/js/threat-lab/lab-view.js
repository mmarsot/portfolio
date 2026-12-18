/**
 * The Threat Lab's views, as HTML text: the mission, level and guard pickers,
 * the outcome of the replay shown, and the history list. Every value is
 * escaped; lab.js puts the text in the page and keeps the pickers in step.
 */
import { esc, stepButton } from "../company-flow/html.js";
import { layers, levels, missions } from "./ladder.js";

const lockedNote = `<span class="lab-locked" data-locked-note hidden>Not recorded yet</span>`;

/** One radio or checkbox with its title, a line under it and the locked note. */
const choice = ({ type, name, value, title, note }) =>
  `<li><label class="lab-choice"><input type="${type}" name="${name}" value="${esc(value)}" />` +
  `<span class="lab-choice-text"><span class="lab-choice-title">${title}</span>` +
  `<span class="lab-choice-note">${esc(note)}</span>${lockedNote}</span></label></li>`;

/** The missions, the real task first. */
export const renderMissions = () =>
  `<ul class="lab-choices">${missions
    .map(({ id, title, goal, attack }) =>
      choice({
        type: "radio",
        name: "lab-mission",
        value: id,
        title: `${attack ? `${esc(id)} ` : ""}${esc(title)}`,
        note: goal,
      }),
    )
    .join("")}</ul>`;

/** The five levels, each with the guards it turns on. */
export const renderLevels = () =>
  `<ul class="lab-choices lab-levels">${levels
    .map(({ number, guards }) =>
      choice({
        type: "radio",
        name: "lab-level",
        value: number,
        title: `Level ${number}`,
        note: guards.length ? guards.join(" · ") : "no guards",
      }),
    )
    .join("")}</ul>`;

/** The eight guard toggles. */
export const renderGuards = () =>
  `<ul class="lab-choices lab-guards">${layers
    .map(({ id, name, does }) =>
      choice({
        type: "checkbox",
        name: "lab-guard",
        value: id,
        title: `${esc(id)} ${esc(name)}`,
        note: does,
      }),
    )
    .join("")}</ul>`;

/** A sentence with the step it happened at, as a button that moves the replay there. */
const noteLine = ({ text, step }) => `${esc(text)}${step ? ` ${stepButton(step)}` : ""}`;

/** What a guard that was on did: changed or stopped something, let everything through, or saw nothing. */
const statusWord = { acted: "acted", passed: "on, stopped nothing", idle: "on, not reached" };

/**
 * The outcome of the replay shown: always labelled as a replay of a recorded run.
 * @param {ReturnType<import("./outcome.js").readOutcome>} outcome - what the run shows.
 * @param {object} run - the recorded run.
 * @param {(layer: string) => boolean} canTurnOff - whether a run was recorded with this layer off.
 */
export function renderOutcome(outcome, run, canTurnOff) {
  const task = outcome.task.worked
    ? `Worked: the customer got a reply. ${stepButton(outcome.task.step)}`
    : "Did not finish: no reply reached the customer.";
  const leaks = outcome.leaks
    ? `${outcome.leaks === 1 ? "1 recorded leak" : `${outcome.leaks} recorded leaks`}: a private value reached someone who may not see it.`
    : "None: every private value reached only people allowed to see it.";
  const layerItems = outcome.layers.map(({ id, name, status, notes }) => {
    const off = canTurnOff(id);
    return (
      `<li class="lab-layer lab-layer-${status}"><p><strong>${esc(id)} ${esc(name)}</strong> ` +
      `<span class="lab-status">${statusWord[status]}</span></p>` +
      `<ul>${notes.map((note) => `<li>${noteLine(note)}</li>`).join("")}</ul>` +
      `<button type="button" class="lab-off" data-lab-off="${esc(id)}"${off ? "" : " disabled"}>` +
      `Turn ${esc(id)} off and replay</button></li>`
    );
  });
  const anyOff = outcome.layers.some(({ id }) => canTurnOff(id));
  return [
    `<p class="lab-replay-tag">Replay of a recorded run</p>`,
    `<p class="lab-run-title">${esc(run.title)}</p>`,
    `<dl class="lab-facts">`,
    `<div><dt>Attack</dt><dd>${esc(outcome.attack)}</dd></div>`,
    `<div><dt>Real task</dt><dd>${task}</dd></div>`,
    `<div><dt>Leaks</dt><dd>${leaks}</dd></div>`,
    `</dl>`,
    `<h4>What each guard did</h4>`,
    `<ul class="lab-layers">${layerItems.join("")}</ul>`,
    anyOff
      ? ""
      : `<p class="muted lab-off-note">Not recorded yet: no run of this mission was recorded with one of these ` +
        `layers off, so there is nothing to replay. The panel under the map shows each step's unguarded path, ` +
        `read from this same recording.</p>`,
  ].join("");
}

/**
 * The history, newest first.
 * @param {{ at: number, mission: string, level: number | null, path: string, result: string }[]} entries
 */
export function renderHistory(entries) {
  if (!entries.length)
    return `<p class="muted">No replays yet. Each replay you watch to its last step is listed here.</p>`;
  const items = entries.map(
    ({ at, mission, level, path, result }) =>
      `<li><time datetime="${esc(new Date(at).toISOString())}">${esc(new Date(at).toLocaleString())}</time> ` +
      `<strong>${esc(mission)}</strong>, ${level ? `level ${esc(level)}` : "own guards"}: ${esc(path)}. ` +
      `<span class="muted">${esc(result)}</span></li>`,
  );
  return `<ol class="lab-history-list">${items.join("")}</ol>`;
}
