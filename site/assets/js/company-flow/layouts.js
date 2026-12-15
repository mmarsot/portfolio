/**
 * Where the workflow player's diagram puts each kind of box, on a desktop and
 * on a phone. Positions are in the drawing's own units; the SVG scales them
 * to the screen.
 */

/** Every node is a box of this size, centred on its position. */
export const nodeSize = { width: 180, height: 62 };

/**
 * The two drawings of the company. Wide, for a desktop: the mail comes in on
 * the left, the assistant hands every text to the checkpoint on its right,
 * and the hosted model sits outside on the far right. Tall, for a phone: the
 * same places turned a quarter, the customer above the company and the
 * hosted model below. Each gives the drawing's size, the company's border,
 * where to write "Outside", and where each kind of node goes; a kind a run
 * can have several of fills a row or column from its first spot.
 */
export const layouts = {
  wide: {
    viewBox: { width: 1200, height: 560 },
    company: { x: 205, y: 14, width: 800, height: 532 },
    outside: [
      { x: 16, y: 34, anchor: "start" },
      { x: 1184, y: 34, anchor: "end" },
    ],
    spots: {
      outside_party: { x: 105, y: 110, dx: 0, dy: 110 },
      gateway: { x: 480, y: 100, dx: 0, dy: 0 },
      store: { x: 310, y: 300, dx: 0, dy: 100 },
      assistant: { x: 520, y: 300, dx: 0, dy: 0 },
      local_model: { x: 310, y: 490, dx: 0, dy: 0 },
      detector: { x: 800, y: 300, dx: 0, dy: 0 },
      memory: { x: 500, y: 470, dx: 0, dy: 0 },
      human_review: { x: 690, y: 470, dx: 0, dy: 0 },
      staff: { x: 890, y: 470, dx: 0, dy: -340 },
      provider: { x: 1100, y: 300, dx: 0, dy: 110 },
    },
  },
  tall: {
    viewBox: { width: 600, height: 880 },
    company: { x: 8, y: 128, width: 584, height: 620 },
    outside: [
      { x: 584, y: 22, anchor: "end" },
      { x: 584, y: 868, anchor: "end" },
    ],
    spots: {
      outside_party: { x: 100, y: 60, dx: 200, dy: 0 },
      gateway: { x: 100, y: 250, dx: 0, dy: 100 },
      assistant: { x: 300, y: 310, dx: 0, dy: 0 },
      store: { x: 500, y: 190, dx: 0, dy: 90 },
      human_review: { x: 500, y: 440, dx: 0, dy: 90 },
      detector: { x: 300, y: 570, dx: 0, dy: 0 },
      staff: { x: 500, y: 640, dx: -400, dy: 0 },
      memory: { x: 110, y: 370, dx: 0, dy: 0 },
      local_model: { x: 100, y: 470, dx: 0, dy: 0 },
      provider: { x: 300, y: 820, dx: 200, dy: 0 },
    },
  },
};
