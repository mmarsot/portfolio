/*
 * The markup of part 1's pipeline explorer, built by assets/js/pipeline-steps.js. The view is the
 * one wide column, centred; its settings fold into a panel on the view's right edge, closed at
 * first, so the reader meets the 3D view and the steps before any knob.
 */
import { captionMarkup } from "./pipeline-caption.js";

/*
 * The viewer's controls. The element ids are the viewer's own: it fills the steps, knobs, texts
 * and stats by id, so they must exist before it runs. They are built here, not written in the
 * page, because without JavaScript they would be dead controls. A control shows only on the
 * steps in its data-steps (numbered from 1); the others the viewer needs keep their defaults.
 */
export const viewerMarkup = `
<!-- The step row sits above the view, so all nine steps fit on one line. -->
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
    <!-- The settings sit folded on the view's right edge, so the view stays centred on the page.
         A group, not a form: the knobs only redraw the view and never submit. -->
    <details class="knobs-panel">
      <!-- A gear, not the word: the button stays small on the view; its name is still "Settings". -->
      <summary aria-label="Settings" title="Settings">
        <svg class="knobs-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path fill-rule="evenodd" d="M19.7 13.0 L22.2 14.3 L20.9 17.6 L18.2 16.7 L16.7 18.2 L17.6 20.9 L14.3 22.2 L13.0 19.7 L11.0 19.7 L9.7 22.2 L6.4 20.9 L7.3 18.2 L5.8 16.7 L3.1 17.6 L1.8 14.3 L4.3 13.0 L4.3 11.0 L1.8 9.7 L3.1 6.4 L5.8 7.3 L7.3 5.8 L6.4 3.1 L9.7 1.8 L11.0 4.3 L13.0 4.3 L14.3 1.8 L17.6 3.1 L16.7 5.8 L18.2 7.3 L20.9 6.4 L22.2 9.7 L19.7 11.0 Z M15.3 12 A3.3 3.3 0 1 0 8.7 12 A3.3 3.3 0 1 0 15.3 12 Z" />
        </svg>
      </summary>
      <div id="knobs" class="knobs" role="group" aria-label="Settings">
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
    </details>
  </section>
</div>
<p id="status" class="status" role="status"></p>
`;
