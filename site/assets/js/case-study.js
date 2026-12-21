/**
 * Part 2's error study: the choice under each case's row recolours the failure in the middle of
 * the row, and the key above the choice follows. Without JavaScript the choice stays hidden and
 * the scans keep their object and background colours, which the key then describes.
 */
for (const lens of document.querySelectorAll(".case-lens")) {
  const viewer = document.getElementById(lens.dataset.case)?.querySelector("pc-view");
  const choice = lens.querySelector(".case-choice");
  if (!viewer || !choice) continue;
  choice.hidden = false;
  choice.addEventListener("change", (event) => {
    const channel = event.target.value;
    viewer.setAttribute("channel", channel);
    lens.dataset.channel = channel;
  });
}
