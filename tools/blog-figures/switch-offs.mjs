/**
 * The second figure of part 5: the accuracy on the 581 test objects after each switch-off, one stage
 * at a time, in three training runs, against the unedited network. Four panels share one axis.
 * Drawn from part-5-inputs-switch.json.
 */
import { grid, marker, RUN_WORDS } from "./dot-plot.mjs";
import { linear, runMarkers } from "./layer-rows.mjs";
import { colours, element, svgDocument, text } from "./svg.mjs";

const LEFT = 128;
const RIGHT = 362;
const ROW = 22;
const GAP = 52;

/** The panels, top to bottom: the title, the input key and the rows (series key and label). */
const PANELS = [
  [
    "Attention off",
    "attention_off",
    [
      ["stage0", "stage 0"],
      ["stage1", "stage 1"],
      ["stage2", "stage 2"],
      ["stages0to2", "stages 0 to 2"],
      ["stage3", "stage 3"],
      ["stage4", "stage 4"],
    ],
  ],
  [
    "Content erased at the entrance",
    "content_erased",
    [
      ["stage0", "stage 0"],
      ["stage1", "stage 1"],
      ["stage2", "stage 2"],
      ["stage3", "stage 3"],
      ["stage4", "stage 4"],
    ],
  ],
  [
    "Both position codes off",
    "position_off_both",
    [
      ["stage0", "stage 0"],
      ["stage1", "stage 1"],
      ["stage2", "stage 2"],
      ["stage3", "stage 3"],
      ["stage4", "stage 4"],
    ],
  ],
  [
    "Position codes, one at a time",
    "position_off_variants",
    [
      ["stage2_attention_code", "stage 2, attention's code"],
      ["stage2_convolution", "stage 2, convolution"],
      ["stage3_attention_code", "stage 3, attention's code"],
      ["stage3_convolution", "stage 3, convolution"],
    ],
  ],
  [
    "Stage 3 attention limited to a few rows",
    "attention_range",
    [
      ["stage3_near", "stage 3, near rows only"],
      ["stage3_random", "as many random rows"],
      ["stage3_band_0_3_to_0_5", "as many, 0.3 to 0.5"],
      ["stage3_band_0_5_to_0_8", "as many, 0.5 to 0.8"],
      ["stage3_band_beyond_0_8", "as many, beyond 0.8"],
      ["stage4_near", "stage 4, near rows only"],
      ["stage4_random", "stage 4, as many random"],
    ],
  ],
];

/**
 * @param {object} inputs - the whole part-5-inputs-switch.json.
 * @returns {string} the SVG.
 */
export function switchOffsFigure(inputs) {
  const scale = linear(0, 100, LEFT, RIGHT);
  const unedited = inputs.unedited.values[0];
  const body = [
    ...RUN_WORDS.flatMap((name, run) => [
      marker(run, 22 + run * 104, 20),
      text(36 + run * 104, 24.5, name, { "font-size": 13 }),
    ]),
  ];
  let top = 44;
  for (const [title, key, rows] of PANELS) {
    const bottom = top + 22 + rows.length * ROW;
    body.push(
      text(16, top + 13, title, { "font-size": 13, "font-weight": 700 }),
      ...grid(scale, [0, 25, 50, 75, 100], top + 22, bottom, String),
      element("line", {
        x1: scale(unedited),
        y1: top + 22,
        x2: scale(unedited),
        y2: bottom,
        stroke: colours.text,
        "stroke-width": 1.5,
      }),
    );
    rows.forEach(([series, label], index) => {
      const y = top + 22 + index * ROW + ROW / 2;
      const { values } = inputs[key][series];
      body.push(text(28, y + 4.5, label, { "font-size": 13 }), ...runMarkers(scale, y, values));
    });
    top = bottom + GAP - 22;
  }
  body.push(
    text(scale(unedited) - 5, 60, `unedited: ${inputs.unedited.texts[0]}`, {
      "font-size": 13,
      "font-weight": 700,
      "text-anchor": "end",
    }),
    text(RIGHT, top + 4, "% of the 581 test objects right", {
      "font-size": 13,
      fill: colours.muted,
      "text-anchor": "end",
    }),
  );
  return svgDocument(
    {
      width: 380,
      height: top + 14,
      title:
        "Switching off attention, content or position in stage 3 breaks the network; the earlier stages hardly matter",
      description: `Accuracy on the 581 test objects after one switch-off at a time, in three training runs, against the unedited ${inputs.unedited.texts[0]}. Attention off in stage 3: ${inputs.attention_off.stage3.texts.join(", ")}. Content erased at the entrance of stage 3: ${inputs.content_erased.stage3.texts.join(", ")}. Both position codes off in stage 3: ${inputs.position_off_both.stage3.texts.join(", ")}; the convolution's alone: ${inputs.position_off_variants.stage3_convolution.texts.join(", ")}. Stage 3 attention limited to the nearest rows (within 0.3 of the radius): ${inputs.attention_range.stage3_near.texts.join(", ")}; to as many random rows: ${inputs.attention_range.stage3_random.texts.join(", ")}; to as many rows from 0.3 to 0.5: ${inputs.attention_range.stage3_band_0_3_to_0_5.texts.join(", ")}; from 0.5 to 0.8: ${inputs.attention_range.stage3_band_0_5_to_0_8.texts.join(", ")}; beyond 0.8: ${inputs.attention_range.stage3_band_beyond_0_8.texts.join(", ")}.`,
    },
    body,
  );
}
