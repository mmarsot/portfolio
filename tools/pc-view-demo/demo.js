/** The QA page's step slider: it drives the stepped viewer's frame, as a post's slider will. */
const slider = document.getElementById("step");
const viewer = document.getElementById("stepped");
slider.addEventListener("input", () => {
  viewer.frame = Number(slider.value);
});
