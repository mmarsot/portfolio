/**
 * Part 1's pipeline explorer caption: a strip joined to the bottom of the 3D view that says where
 * the reader is ("Step 3 of 9", one dot per step) and what the step does in one sentence, so the
 * step is explained without scrolling. The sentence is each note's data-brief; the full note
 * stays in its bar below the explorer.
 */

/** The caption's markup, placed under the view; the legend ids are the viewer's own. */
export const captionMarkup = `
<div class="view-caption">
  <span class="caption-progress" aria-hidden="true"></span>
  <div class="caption-head">
    <span class="caption-count" id="caption-count"></span>
    <span class="caption-dots" aria-hidden="true"></span>
  </div>
  <p class="caption-brief" id="caption-brief" aria-live="polite"></p>
  <p class="view-legend">
    <span id="gradient" class="gradient" hidden></span><span id="legend"></span>
  </p>
</div>
`;

/**
 * Fills the caption for the step on screen.
 *
 * @param {HTMLElement} card - the caption, built from captionMarkup.
 * @param {HTMLElement[]} notes - the step notes, in step order, each with a data-brief.
 * @param {number} firstModelStep - the first step of the model group, from 0, for the dot colours.
 * @returns {(active: number) => void} shows step `active`, from 0.
 */
export function createCaption(card, notes, firstModelStep) {
  const dots = card.querySelector(".caption-dots");
  dots.replaceChildren(
    ...notes.map((_, index) => {
      const dot = document.createElement("span");
      dot.className = index >= firstModelStep ? "caption-dot model" : "caption-dot";
      return dot;
    }),
  );
  const count = card.querySelector("#caption-count");
  const brief = card.querySelector("#caption-brief");
  const progress = card.querySelector(".caption-progress");

  return (active) => {
    count.textContent = `Step ${active + 1} of ${notes.length}`;
    brief.textContent = notes[active].dataset.brief;
    [...dots.children].forEach((dot, index) => {
      dot.classList.toggle("passed", index < active);
      dot.classList.toggle("current", index === active);
    });
    // While playing, the line along the strip's top edge fills once per step: restart it.
    progress.classList.remove("running");
    void progress.offsetWidth;
    progress.classList.add("running");
  };
}
