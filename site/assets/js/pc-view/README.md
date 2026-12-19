# `<pc-view>`: the blog's point-cloud viewer

One small orbitable 3D view of one object (about 2,048 points, up to ~10,000),
drawn with Canvas 2D: project, sort far to near, stamp a disc per point. No
library, no WebGL, so a post can hold a dozen of them. Written by hand; no build.

## Use

```html
<link rel="stylesheet" href="../../assets/css/pc-view.css" />
<link rel="stylesheet" href="../../assets/css/pc-view-palette.css" />
<script type="module" src="../../assets/js/pc-view/pc-view.js"></script>

<figure>
  <pc-view src="bundles/objects/edge-1.pcv" group="case-1" channel="part" label="A chair seen from the front">
    <img src="still.webp" width="600" height="450" alt="A chair seen from the front" />
  </pc-view>
  <figcaption>…</figcaption>
</figure>
```

The `<img>` is the still twin: it is what a reader sees without JavaScript,
before the viewer is near the screen, or when the bundle fails to load. The
canvas replaces it once drawn; both take the same 4:3 box (`--pcv-aspect`), so
nothing moves. `tests/pc-view.test.mjs` fails if a page's viewer lacks the still
with alt text, a `label`, its figure and caption, or the posts' CSP.

| Attribute  | Meaning                                                                         |
| ---------- | ------------------------------------------------------------------------------- |
| `src`      | The pcv bundle (same origin).                                                   |
| `label`    | The 3D view's accessible name.                                                  |
| `group`    | Viewers with the same group share yaw, tilt, zoom and the active channel name.  |
| `channel`  | Active channel name (default: the bundle's first).                              |
| `frame`    | 0-based frame of the active channel, for a step slider; clamped.                |
| `yaw`      | Opening turn in degrees (default -35). The group's first viewer sets it.        |
| `tilt`     | Opening tilt in degrees (default 18). Reset returns to the opening view.        |
| `controls` | Show one button per channel when the bundle has several.                        |
| `hint`     | One small turn and back once drawn (once per group; never with reduced motion). |

Properties: `channel`, `frame`, `frames` (read-only count), `view`
(`{ yaw, tilt, zoom }`, degrees and a factor; setting it moves the whole group)
and `reset()`. Events: `pcview-ready` (bubbles, after the first draw) and
`pcview-viewchange` (`detail` is the view). The element sets `data-state` to
`idle`, `loading`, `ready` or `error`. The module also exports `groups`, the
page's linked-group store.

## Input, and why a phone can always scroll

The stage has `touch-action: pan-y`: a vertical swipe scrolls the post, one
finger swiped sideways turns the object and a pinch zooms; tilt needs a mouse
drag or the keyboard (up and down arrow keys). A plain mouse wheel scrolls the
page; only ctrl+wheel (also a trackpad pinch) zooms. The mouse drags to turn
and tilt. When the stage has focus: arrow keys turn and tilt, `+`/`-` zoom, `0` or `Home` reset; other keys stay with the
page. The `+`, `−` and reset buttons are real buttons. The hint ("Drag to
turn", "Swipe sideways to turn" on touch screens) goes at the first interaction.

Nothing animates by itself apart from the opt-in `hint`; a draw happens only
when the view, channel, frame, size or theme changes. Bundles load when the
viewer comes within 300 px of the screen.

## Colours

`pc-view-palette.css` holds the colours as custom properties, one set per
theme: categories in Okabe-Ito order with a muted grey (`--pcv-muted`) for
background, which is also drawn smaller and fainter (the second cue; the legend
says "faint"); a sequential ramp (`--pcv-scalar-1..5`) whose low end stays
visible; a blue-orange diverging ramp (`--pcv-diverging-1..5`) with a neutral
middle. Far points fade towards the page (`--pcv-fade`); a faint ground ring
(`--pcv-ring`) at the object's lowest point keeps "up" readable. The legend is
HTML under the stage.

## The pcv bundle format, version 1 (frozen)

Little-endian. One file per object:

| Bytes         | Content                                                                               |
| ------------- | ------------------------------------------------------------------------------------- |
| 0–2           | `PCV`                                                                                 |
| 3             | version, `1`                                                                          |
| 4–7           | uint32 point count N                                                                  |
| 8–11          | uint32 byte length L of the JSON table                                                |
| 12…12+L       | UTF-8 JSON `{ "channels": [...], "meta"?: { "class": "chair" } }`                     |
| one zero byte | only if 12+L is odd                                                                   |
| 6N            | Int16 positions x,y,z interleaved, `round(coord × 32767)`, unit sphere                |
| per channel   | `frames × N` bytes: Uint8 (`category`, `scalar` 0..255), Int8 (`diverging` −127..127) |

A channel entry: `name`, `kind` (`category`, `scalar` or `diverging`),
`frames` (count, default 1), and optional `title`, `labels` (category names by
value), `muted` (category values drawn as background; default: the label
`background`), `low` / `mid` / `high` (ramp end labels), `frameLabels`.
Positions are z up, centred and scaled into the unit sphere as the
pipeline explorer's resize step (upright). `meta` holds at most a class
name: never a dataset row, file or other label. `decode()` and `encode()` are
in `decode.js`; the exporter writes the same bytes from Python.

Sizes: a 2,048-point object with the `part` channel is 14.5 kB (about 12.6 kB
gzipped; quantised positions barely compress); with two channels 16.5 kB; each
further channel or frame adds 2 kB. 10,000 points with four channels: 100 kB.

## Files and size

`pc-view.js` (the element), `decode.js` (format), `camera.js` (projection,
depth order, ground ring), `link.js` (groups), `colour.js` (values to colours),
`render.js` (sprite stamping), `controls.js` (input), `markup.js` (stage,
legend, buttons). All JS and both CSS files: 45.9 kB as written (14.6 kB
gzipped); 17.0 kB minified with esbuild (7.0 kB gzipped).

## Speed

Median full redraw at 600×450 CSS px in headless Chrome (software canvas):
2,048 points 3.2 ms (12.6 ms with 4× CPU slowdown), 10,000 points 15 ms (64 ms
at 4×); projection and sort take 0.2 ms of that, stamping the rest. Twelve
2,048-point viewers scrolled into view: all drawn in 87 ms (430 ms at 4×). So:
up to a dozen 2,048-point viewers per page stay within one 60 fps frame per
drag step even on a slow phone; 10,000-point objects turn smoothly on a laptop
and at about 15 fps on a slow phone.
