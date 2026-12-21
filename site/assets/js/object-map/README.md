# Object map: part 2's layer viewer with a lens

Part 2's layer viewer (`../pointcloud-layers/`) is a pinned build that must not
be edited. The object map is fused with it: it paints its own canvas over the
viewer's map and adds what the viewer lacks.

| File            | Role                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------- |
| `data.js`       | Reads the bundle; places at a slider point; lens coverage; group sentences. No DOM.               |
| `draw.js`       | Paints the map: theme ground, dots, names, outlines, rings, the fisheye lens.                     |
| `follow.js`     | Follows the viewer through its own controls and runs the same slide between layers.               |
| `scan.js`       | Fills and places the card of a picked dot, with an edge case's copied 3D scan.                    |
| `wording.js`    | Renames the viewer's "before/after fine-tuning" to "frozen/fine-tuned encoder", as the post does. |
| `object-map.js` | Wires it up: canvas, lens, picking, keyboard, the card and the panel under the map.               |

## What it shows

- Every test object where the viewer draws it: same bundle, same framing (the
  viewer's reach over every layer and network, under a 52-pixel title band) and
  the same 450 ms eased slide between layers, none while the slider is dragged.
- The fine-tuned run's mistakes outlined, from the bundle's `predicted` array
  (`../pointcloud-layers/README.md`).
- A lens that follows the pointer, spreads out the dots under it (a fisheye) and
  says which classes and mistakes it covers. A click pins the lens or picks a
  dot; arrows and Enter do the same from the keyboard; Escape clears.
- A small card beside a picked dot, clear of the pinned lens and inside the
  map: its true label and the fine-tuned network's prediction, marked when
  wrong, and a close button.
- The four edge cases ringed and numbered. The page gives each case's recorded
  place on the class-score map and the script rings the bundle's object nearest
  it. The card of a picked case holds its 3D scan, copied from its figure in
  section 2, so the map shows no scan the post does not already publish.

## Following the viewer

The viewer's state is read from its controls: the checked network input, the
slider's value, the class button marked `active`, the "names on the map" box. A
`MutationObserver` on the viewer's root wakes the map on every change the viewer
makes to its page (it rewrites the layer's title on every move), so no frame
loop runs while nothing moves.

## Theme

The map's ground, lens and ink are CSS custom properties in
`../../css/object-map.css`, light and dark; the same file themes the viewer's
title and class buttons once the map runs (`.object-map-live`).
`tests/object-map.test.mjs` checks the ink stays readable on both grounds.
