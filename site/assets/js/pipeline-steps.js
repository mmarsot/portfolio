/*
 * Part 1's data section: the pipeline explorer leads, and below it every step's
 * note stays listed as a bar the reader opens, so the whole pipeline is always in view.
 *
 * The built viewer (assets/js/pointcloud-explorer/viewer.js) is about 2.5 MB
 * with its first object, so it loads only when the reader comes near it. It
 * marks the step on screen with the class "active" on one of its step buttons;
 * this script watches for that and marks the matching note's bar.
 */
import { captionMarkup, createCaption } from "./pipeline-caption.js";
import { addPlayButton } from "./pipeline-play.js";

/*
 * The viewer's controls. The element ids are the viewer's own: it fills the steps, knobs, texts
 * and stats by id, so they must exist before it runs. They are built here, not written in the
 * page, because without JavaScript they would be dead controls. A control shows only on the
 * steps in its data-steps (numbered from 1); the others the viewer needs keep their defaults.
 */
const viewerMarkup = `
<!-- The step row spans both columns, so all nine steps fit on one line. -->
<p class="step-groups" aria-hidden="true">
  <span class="step-group-data" data-from="1">Data</span>
  <span class="step-group-model" data-from="8">Model</span>
</p>
<nav id="steps" class="steps" aria-label="Steps"></nav>
<div class="layout">
  <section class="view-column" aria-label="3D view">
    <div class="view" id="view">
      <div class="view-title" id="title"></div>
      <div class="view-note" id="note"></div>
    </div>
    ${captionMarkup}
    <!-- The viewer keeps the step in this range; the step row above is the control a reader uses. -->
    <input id="step" type="range" min="0" max="8" value="0" aria-label="Step" hidden />
    <!-- The viewer writes a short text per step here; the step notes below say it, so it stays hidden. -->
    <p id="text" hidden></p>
    <!-- The viewer writes its glossary here; the post explains those words where they appear. -->
    <dl id="glossary" hidden></dl>
  </section>
  <!-- A group, not a form: the knobs only redraw the view and never submit. -->
  <div id="knobs" class="knobs" role="group" aria-label="Knobs">
    <!-- The object is the one control every step shares, so it leads the column. -->
    <fieldset class="object-choice">
      <legend>Object</legend>
      <select id="bundle" aria-label="Object"></select>
      <details>
        <summary>or open a bundle file</summary>
        <input id="file" type="file" accept=".json,application/json" aria-label="Open a bundle file" />
      </details>
    </fieldset>
    <fieldset data-steps="">
      <legend>Colour by</legend>
      <select id="colour" aria-label="Colour by"></select>
    </fieldset>
    <fieldset data-steps="2">
      <label><input id="upright-box" type="checkbox" /> Turn upright</label>
      <!-- The viewer reads this menu; the checkbox above sets it. -->
      <select id="upright" aria-label="Turn upright" hidden>
        <option value="stored">no</option>
        <option value="z_up">yes</option>
      </select>
    </fieldset>
    <fieldset data-steps="4">
      <legend>Random stretch <small>(training only)</small></legend>
      <select id="stretch" aria-label="Random stretch"></select>
    </fieldset>
    <fieldset data-steps="7">
      <legend>Voxel size <output id="voxel-value"></output></legend>
      <input id="voxel" type="range" min="0" max="2" step="1" value="1" aria-label="Voxel size" />
    </fieldset>
    <fieldset data-steps="9">
      <legend>Pooling level <output id="level-value"></output></legend>
      <input
        id="level"
        type="range"
        min="1"
        max="4"
        step="1"
        value="4"
        aria-label="Pooling level"
      />
    </fieldset>
    <fieldset data-steps="8">
      <legend>Show</legend>
      <label><input id="path" type="checkbox" checked /> the ordering path</label>
    </fieldset>
    <fieldset data-steps="">
      <legend>Show</legend>
      <label><input id="ghost" type="checkbox" checked /> the previous step in grey</label>
      <label id="heat-label"
        ><input id="heat" type="checkbox" /> what changed, as a heatmap
        <small id="heat-steps"></small
      ></label>
    </fieldset>
    <dl id="stats" class="stats"></dl>
  </div>
</div>
<p id="status" class="status" role="status"></p>
`;

const root = document.getElementById("pipeline");
document.getElementById("pipeline-viewer").innerHTML = viewerMarkup;
const steps = document.getElementById("steps");
const notes = [...document.querySelectorAll(".step-note")];
const stepControls = [...root.querySelectorAll("fieldset[data-steps]")];

/** Puts each group label ("Data", "Model") above the first step of its group. */
function placeGroupLabels() {
  const row = root.querySelector(".step-groups");
  for (const label of row.children) {
    const first = steps.children[Number(label.dataset.from) - 1];
    if (!first) continue;
    const left = first.getBoundingClientRect().left - row.getBoundingClientRect().left;
    label.style.left = `${Math.max(0, left)}px`;
  }
}
window.addEventListener("resize", placeGroupLabels);
steps.addEventListener("scroll", placeGroupLabels, { passive: true });

/** The step name in a note's heading, "7. Voxels: one point per cube" giving "voxels". */
const stepName = (note) =>
  note
    .querySelector("h3")
    .textContent.split(":")[0]
    .replace(/^\d+\.\s*/, "")
    .toLowerCase();

/**
 * Once the viewer has drawn its step buttons: marks the active step's note, shows only its
 * controls, and gives each note but the last a button to the next step.
 */
function showActiveStep() {
  const buttons = [...steps.children];
  const active = buttons.findIndex((button) => button.classList.contains("active"));
  if (active < 0) return;
  notes.forEach((note, index) => {
    note.classList.toggle("on-screen", index === active);
  });
  showCaption ??= createCaption(root.querySelector(".view-caption"), notes, firstModelStep);
  showCaption(active);
  for (const control of stepControls) {
    control.hidden = !control.dataset.steps.split(" ").includes(String(active + 1));
  }
  lastActive = active;
  showUpright();
  if (!root.classList.contains("steps-live")) {
    addNextButtons();
    addPlayButton(root, steps, root.querySelector(".caption-head"));
  }
  placeGroupLabels();
  root.classList.add("steps-live");
}

/*
 * Turn upright is one checkbox, shown at step 2 and ticked at first: from step 2 on the object
 * stands upright, which is easier to read. Unticking it follows the stored pose the model sees
 * through the later steps. The raw scan, step 1, always shows the stored pose.
 */
let lastActive = -1;
let uprightWanted = true;
let showCaption;
const firstModelStep = Number(root.querySelector(".step-group-model").dataset.from) - 1;
const uprightBox = document.getElementById("upright-box");
const uprightMenu = document.getElementById("upright");

function showUpright() {
  uprightBox.checked = uprightWanted;
  const pose = lastActive >= 1 && uprightWanted ? "z_up" : "stored";
  if (uprightMenu.value === pose) return;
  uprightMenu.value = pose;
  // The viewer redraws on an input event from its controls.
  uprightMenu.dispatchEvent(new Event("input", { bubbles: true }));
}

uprightBox.addEventListener("change", () => {
  uprightWanted = uprightBox.checked;
  showUpright();
});

/*
 * Each note's "next step" button keeps the reader in the notes: it folds this bar, opens the next
 * one where the reader is, and moves the viewer to that step too, without scrolling back up to it.
 */
function addNextButtons() {
  notes.slice(0, -1).forEach((note, index) => {
    const nextNote = notes[index + 1];
    const next = document.createElement("button");
    next.type = "button";
    next.className = "step-next";
    next.textContent = `Next step: ${stepName(nextNote)}`;
    next.addEventListener("click", () => {
      note.open = false;
      nextNote.open = true;
      nextNote.querySelector("summary").scrollIntoView({ behavior: "smooth", block: "nearest" });
      steps.children[index + 1]?.click();
    });
    note.append(next);
  });
}

new MutationObserver(showActiveStep).observe(steps, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ["class"],
});

/** Adds the viewer's module script once; the browser runs it like a script in the page head. */
function loadViewer() {
  if (document.querySelector("script[data-pipeline-viewer]")) return;
  const script = document.createElement("script");
  script.type = "module";
  script.src = root.dataset.viewer;
  script.dataset.pipelineViewer = "";
  document.head.append(script);
}

if ("IntersectionObserver" in window) {
  const watcher = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watcher.disconnect();
      loadViewer();
    },
    { rootMargin: "800px 0px" },
  );
  watcher.observe(root);
} else {
  loadViewer();
}
