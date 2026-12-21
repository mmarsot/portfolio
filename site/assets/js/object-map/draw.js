/**
 * Drawing side of part 2's object map, laid over the layer viewer's own map: dots in their
 * class's colour and marker where the viewer puts them, class names, the four odd objects ringed
 * and numbered, mistakes outlined, and a lens that spreads out the dots under it (a fisheye), so
 * a crowded group can be told apart. It paints the whole map, so the map follows the page's theme.
 */

const FADED = 0.14;

/**
 * The map's own colours, from the figure's CSS custom properties (object-map.css), so the map
 * follows the page's light or dark theme: ground, the lens's lighter disc, and ink for outlines.
 */
export function readTheme(element) {
  const style = getComputedStyle(element);
  const value = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
  return {
    ground: value("--map-ground", "#fbfbf9"),
    lens: value("--map-lens", "#ffffff"),
    ink: value("--map-ink", "#191919"),
  };
}
/** How strongly the lens spreads its dots: 0 is a plain circle, higher pushes them further apart. */
const SPREAD = 3;

/** Draws one dot in its class's marker. */
function dot(context, marker, x, y, size) {
  context.beginPath();
  if (marker === "triangle") {
    context.moveTo(x, y - size * 1.25);
    context.lineTo(x + size * 1.05, y + size * 0.6);
    context.lineTo(x - size * 1.05, y + size * 0.6);
    context.closePath();
  } else if (marker === "square") {
    context.rect(x - size * 0.95, y - size * 0.95, size * 1.9, size * 1.9);
  } else {
    context.arc(x, y, size, 0, 2 * Math.PI);
  }
}

/**
 * Where a point lands once the lens spreads it: points under the lens move away from its centre,
 * more near the centre than at the rim, and the rim stays put (Sarkar and Brown's fisheye).
 * @param {[number, number]} point - in pixels.
 * @param {{ x: number, y: number, radius: number } | null} lens - in pixels.
 * @returns {[number, number, boolean]} the drawn place, and whether the lens covers it.
 */
export function throughLens([x, y], lens) {
  if (!lens) return [x, y, false];
  const dx = x - lens.x;
  const dy = y - lens.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= lens.radius || distance === 0) return [x, y, distance === 0];
  const share = distance / lens.radius;
  const spread = (lens.radius * ((SPREAD + 1) * share)) / (SPREAD * share + 1) / distance;
  return [lens.x + dx * spread, lens.y + dy * spread, true];
}

/**
 * Draws the whole map.
 * @param {CanvasRenderingContext2D} context - already scaled to CSS pixels.
 * @param {object} view - width and height, place(object) in pixels, data, cases, lens, highlight
 *   (class index or -1), selected (object or -1), showMistakes, names ({ label, x, y } in pixels,
 *   or null) and theme (from readTheme).
 */
export function drawMap(context, view) {
  const { width, height, place, data, cases, lens, highlight, selected, showMistakes, theme } = view;
  const { classes, labels, predicted } = data;
  const { ground, ink } = theme;
  context.fillStyle = ground;
  context.fillRect(0, 0, width, height);
  const radius = Math.max(2.4, Math.min(3.6, Math.min(width, height) / 160));
  if (lens) {
    context.fillStyle = theme.lens;
    context.beginPath();
    context.arc(lens.x, lens.y, lens.radius, 0, 2 * Math.PI);
    context.fill();
  }
  const mistaken = (object) => showMistakes && predicted && predicted[object] !== labels[object];
  labels.forEach((label, object) => {
    const [x, y, covered] = throughLens(place(object), lens);
    const quiet = highlight >= 0 && label !== highlight;
    context.globalAlpha = quiet ? FADED : 0.9;
    context.fillStyle = classes[label].colour;
    dot(context, classes[label].marker, x, y, covered ? radius * 1.5 : radius);
    context.fill();
    if (mistaken(object) && !quiet) {
      context.globalAlpha = 1;
      context.strokeStyle = ink;
      context.lineWidth = 1.4;
      context.stroke();
    }
  });
  context.globalAlpha = 1;
  if (view.names) drawNames(context, view);
  if (lens) {
    context.strokeStyle = ink;
    context.lineWidth = lens.pinned ? 2.5 : 1.5;
    context.setLineDash(lens.pinned ? [] : [5, 4]);
    context.beginPath();
    context.arc(lens.x, lens.y, lens.radius, 0, 2 * Math.PI);
    context.stroke();
    context.setLineDash([]);
  }
  context.font = "700 12px system-ui, sans-serif";
  context.textAlign = "center";
  cases.forEach((object, at) => {
    const [x, y] = throughLens(place(object), lens);
    context.strokeStyle = ink;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, 9, 0, 2 * Math.PI);
    context.stroke();
    context.lineWidth = 3;
    context.strokeStyle = ground;
    context.strokeText(String(at + 1), x + 13, y - 9);
    context.fillStyle = ink;
    context.fillText(String(at + 1), x + 13, y - 9);
  });
  if (selected >= 0) {
    const [x, y] = throughLens(place(selected), lens);
    context.strokeStyle = ink;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x, y, 13, 0, 2 * Math.PI);
    context.stroke();
  }
}

/** Each class's name at its objects' median place, on a patch of ground so it reads over dots. */
function drawNames(context, { names, data, highlight, theme }) {
  context.font = "600 12px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "bottom";
  for (const { label, x, y } of names) {
    if (highlight >= 0 && highlight !== label) continue;
    const name = data.classes[label].name;
    const width = context.measureText(name).width;
    context.globalAlpha = 0.75;
    context.fillStyle = theme.ground;
    context.fillRect(x - width / 2 - 2, y - 20, width + 4, 15);
    context.globalAlpha = 1;
    context.fillStyle = theme.ink;
    context.fillText(name, x, y - 6);
  }
  context.textBaseline = "alphabetic";
}
