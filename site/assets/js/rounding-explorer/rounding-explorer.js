/**
 * The rounding explorer of the "Model quantization" post: a slider for the bits, redrawing the
 * weights and the accuracy lines. The markup holds the slider and two empty drawings; without a
 * script the page shows its table instead.
 */
import { rounding } from "./data.js";
import { accuracyDrawing, readout, viewBox, weightsDrawing } from "./draw.js";

for (const root of document.querySelectorAll(".rounding-explorer")) {
  const slider = root.querySelector("input[type='range']");
  const name = root.querySelector(".rounding-width");
  const [weights, accuracy] = root.querySelectorAll("svg");
  const line = root.querySelector(".rounding-readout");
  for (const drawing of [weights, accuracy]) drawing.setAttribute("viewBox", viewBox);

  const redraw = () => {
    const index = Number(slider.value);
    const words = `${rounding.widths[index].bits} bits`;
    weights.innerHTML = weightsDrawing(rounding, index);
    accuracy.innerHTML = accuracyDrawing(rounding, index);
    name.textContent = words;
    slider.setAttribute("aria-valuetext", words);
    line.textContent = readout(rounding, index);
  };
  root.addEventListener("input", redraw);
  root.hidden = false;
  redraw();
}
