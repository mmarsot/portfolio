// Figures open full size. On a phone a wide drawing's labels are a few pixels tall; a tap
// on the figure, or on its button, shows it large, to move around in. Without JavaScript the
// pages stay as they are. Styles are in ../css/figure-viewer.css.

/** The still pictures of the posts, the thesis and the papers; viewers with their own controls are left alone. */
const STILL_PICTURES = [
  "figure.post-figure > img",
  "figure.post-figure > div.figure-scroll-box > img",
  "figure.paper-figure > img",
  "li.paper-card > img",
].join(", ");

/** The pictures of a page that open full size. A Blog card's picture opens its post instead. */
export function enlargeableFigures(document) {
  return [...document.querySelectorAll(STILL_PICTURES)].filter((image) => !image.closest(".post-card"));
}

/** From this window width up, an enlarged figure fits the window instead of spilling over it. */
const WIDE_WINDOW = 768;

/**
 * How wide to draw an enlarged figure, in CSS pixels: at least the size it was drawn at, and
 * half as big again as on the page. A phone lets it spill over, to be moved around.
 */
export function enlargedWidth({ drawnWidth, shownWidth, windowWidth }) {
  const wanted = Math.max(drawnWidth, shownWidth * 1.5);
  const widest = windowWidth >= WIDE_WINDOW ? windowWidth - 64 : windowWidth * 2.5;
  return Math.round(Math.min(wanted, widest));
}

/** Makes the figure grow from its place into the viewer and back, unless less motion is asked for. */
function grow(window, from, to, change) {
  const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (lessMotion || !window.document.startViewTransition) return change();
  // The same name before and after tells the browser the two pictures are one element.
  from.style.viewTransitionName = "enlarged-figure";
  const transition = window.document.startViewTransition(() => {
    from.style.viewTransitionName = "";
    to.style.viewTransitionName = "enlarged-figure";
    change();
  });
  transition.finished.finally(() => (to.style.viewTransitionName = ""));
}

function button(document, className, label, symbol) {
  const element = document.createElement("button");
  element.setAttribute("type", "button");
  element.setAttribute("class", className);
  element.setAttribute("aria-label", label);
  element.textContent = symbol;
  return element;
}

/** The one full-window dialog of a page; returns the function that shows a picture in it. */
function buildViewer(window) {
  const { document } = window;
  const dialog = document.createElement("dialog");
  dialog.setAttribute("class", "figure-viewer");
  dialog.setAttribute("aria-label", "Enlarged figure");
  const scroll = document.createElement("div");
  scroll.setAttribute("class", "figure-viewer-scroll");
  const large = document.createElement("img");
  scroll.append(large);
  dialog.append(button(document, "figure-viewer-close", "Close", "✕"), scroll);
  document.querySelector("body").append(dialog);

  let source = null;
  // A click anywhere closes; Escape is the dialog's own.
  dialog.addEventListener("click", () => grow(window, large, source, () => dialog.close()));

  return (image) => {
    source = image;
    const drawnWidth = image.naturalWidth || Number(image.getAttribute("width"));
    const shownWidth = image.getBoundingClientRect().width;
    large.setAttribute("src", image.getAttribute("src"));
    large.setAttribute("alt", image.getAttribute("alt") ?? "");
    large.style.width = `${enlargedWidth({ drawnWidth, shownWidth, windowWidth: window.innerWidth })}px`;
    // Drawings without their own background keep the colour of the card they sat on.
    large.style.background = window.getComputedStyle(image.closest("figure") ?? image).backgroundColor;
    grow(window, image, large, () => dialog.showModal());
  };
}

/** Gives every figure of the page its button, and makes the picture itself open it too. */
export function setUpFigureViewer(window) {
  const { document } = window;
  const images = enlargeableFigures(document);
  if (images.length === 0) return;
  const open = buildViewer(window);
  for (const image of images) {
    const enlarge = button(document, "figure-enlarge", "Enlarge figure", "⤢");
    // Beside the caption where there is one, under the picture otherwise: never on top of it.
    const caption = image.closest("figure")?.querySelector("figcaption");
    if (caption) caption.prepend(enlarge);
    else image.after(enlarge);
    image.classList.add("figure-enlargeable");
    enlarge.addEventListener("click", () => open(image));
    image.addEventListener("click", () => open(image));
  }
}

if (typeof window !== "undefined") setUpFigureViewer(window);
