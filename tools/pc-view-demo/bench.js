/**
 * Draw-time benchmark for the QA page (not published): median time of one full
 * redraw (project, sort, stamp) at 600x450 CSS px, for each bundle given.
 * Run from the browser console or devtools eval: (await import("./bench.js")).bench([...]).
 */
import { colourPoints } from "../../site/assets/js/pc-view/colour.js";
import { decode } from "../../site/assets/js/pc-view/decode.js";
import { createRenderer } from "../../site/assets/js/pc-view/render.js";

const colours = {
  category: [[0, 114, 178]],
  muted: [140, 133, 119],
  scalar: [
    [189, 182, 168],
    [74, 18, 89],
  ],
  diverging: [
    [31, 95, 168],
    [201, 195, 184],
    [184, 78, 20],
  ],
};

export async function bench(files, ratio = 1, repeats = 41) {
  const results = {};
  for (const file of files) {
    const data = decode(await (await fetch(file)).arrayBuffer());
    const canvas = document.createElement("canvas");
    document.body.append(canvas);
    const renderer = createRenderer(canvas);
    renderer.setStyle(colourPoints(data.channels[0], data.channels[0].frames[0], colours), [255, 253, 249]);
    const times = [];
    for (let run = 0; run < repeats; run++) {
      const start = performance.now();
      renderer.draw(
        data.positions,
        { yaw: run * 9, tilt: 18, zoom: 1 },
        { width: 600, height: 450, ratio, ring: "#ccc" },
      );
      canvas.getContext("2d").getImageData(0, 0, 1, 1); // wait for the raster work, not just the queueing
      times.push(performance.now() - start);
    }
    canvas.remove();
    times.sort((a, b) => a - b);
    results[`${data.count} points @${ratio}x`] = Number(times[repeats >> 1].toFixed(2));
  }
  return results;
}
