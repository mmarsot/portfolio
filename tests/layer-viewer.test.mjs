/**
 * Layer viewer checks: part 2 of the point-cloud blog series embeds a built
 * copy of the pointcloud-xai layer viewer, showing maps exported from the
 * study's runs. The page may load only from the site, each bundle holds only
 * 2-D map positions, classes and scores (never a point of a scan, an object id
 * or a link to the dataset), and the provenance note must describe the files
 * served.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { listSiteFiles, readPage, resolveToFile, siteRoot } from "./site-files.mjs";

const viewerFolder = "assets/js/pointcloud-layers";
const postPage = "blog/point-cloud-classifier-part-2/index.html";
const post = readPage(postPage);
const bundleFolder = resolveToFile(postPage, post.querySelector("#lv-root").getAttribute("data-bundles"));
const read = (file) => readFileSync(path.join(siteRoot, file));
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const provenance = read(`${viewerFolder}/README.md`).toString("utf8");
const bundleNames = listSiteFiles(bundleFolder)
  .map((file) => path.posix.basename(file))
  .filter((name) => name !== "index.json");

/** Every key a published layer bundle may hold, by where it sits. */
const ALLOWED_KEYS = {
  bundle: [
    "arrays",
    "classes",
    "format",
    "labels",
    "layers",
    "name",
    "objects",
    "predicted",
    "source",
    "states",
    "title",
    "version",
  ],
  class: ["colour", "marker", "name"],
  layer: ["after", "before", "key", "width"],
  side: ["knn", "positions", "silhouette"],
  array: ["data", "dtype", "scale", "shape"],
};

const keysOf = (object) => Object.keys(object).sort();

describe("layer viewer in part 2", () => {
  test("the browser lets the post load only from the site", () => {
    // The viewer fetches its maps as the page runs: the page's policy makes the browser refuse
    // other origins, and it stands before everything the page loads.
    const elements = post.querySelectorAll("head > *");
    const policyAt = elements.findIndex(
      (element) => element.getAttribute("http-equiv") === "Content-Security-Policy",
    );
    assert.ok(policyAt >= 0, "the page has a policy");
    assert.ok(
      elements
        .slice(0, policyAt)
        .every((element) => !element.getAttribute("src") && !element.getAttribute("href")),
      "nothing loads before the policy",
    );
    const sources = elements[policyAt]
      .getAttribute("content")
      .split(";")
      .map((directive) => directive.trim().split(/\s+/))
      .filter(([name]) => name);
    assert.deepEqual(Object.fromEntries(sources.map(([name, ...rest]) => [name.toLowerCase(), rest])), {
      "default-src": ["'self'"],
      "connect-src": ["'self'"],
    });
  });

  test("the post runs the viewer from the site and offers only the published bundles", () => {
    // The page loads the built viewer, the script that groups its layer buttons, the object map
    // the object viewers' script and the error study's colour choice, and its dataset menu lists
    // exactly the bundle files served.
    const scripts = post.querySelectorAll("script").map((script) => script.getAttribute("src"));
    assert.deepEqual(scripts, [
      "../../assets/js/pointcloud-layers/layers.js",
      "../../assets/js/layer-groups.js",
      "../../assets/js/object-map/object-map.js",
      "../../assets/js/pc-view/pc-view.js",
      "../../assets/js/case-study.js",
    ]);
    const { bundles } = JSON.parse(read(`${bundleFolder}/index.json`));
    assert.deepEqual(bundles.map((name) => `${name}.json`).sort(), [...bundleNames].sort());
  });

  test("the viewer shows OBJ_BG only, with no dataset menu to pick from", () => {
    // The series keeps OBJ_BG only (part 1): the viewer loads no other version, and its menu, which
    // the script still fills, stays out of sight.
    const { bundles } = JSON.parse(read(`${bundleFolder}/index.json`));
    assert.deepEqual(bundles, ["layers-obj_bg"]);
    assert.ok(post.getElementById("lv-variant").closest("[hidden]"), "the dataset menu is hidden");
  });

  test("the map carries a warning sign that says why a map can fool us", () => {
    // Pointing at or focusing the sign in the map's corner shows the warning, and a screen reader
    // hears it as the sign's description.
    const sign = post.querySelector("#lv-view .map-warning-mark");
    assert.equal(sign?.tagName, "BUTTON");
    const note = post.getElementById(sign.getAttribute("aria-describedby"));
    assert.match(note.text, /A map can fool us\./);
    assert.equal(note.parentNode, sign.parentNode);
  });

  test("the warning's sign and card follow the reader's theme", () => {
    // In the dark theme the warning opens as a dark card like the post's other notes, not a white
    // one: its colours are the site's theme colours, with no fixed colour of its own.
    const css = read("assets/css/map-warning.css").toString();
    const colours = [...css.matchAll(/^\s*(?:color|background|border)[^:]*:\s*([^;]+);/gm)].map(
      (match) => match[1],
    );
    assert.ok(colours.length >= 4, "the sign and card set their colours");
    for (const value of colours) assert.doesNotMatch(value, /#[0-9a-f]{3,8}\b|rgb\(/i, value);
  });

  test("the viewer shows no glossary list: each word is defined in a note where it appears", () => {
    // The viewer still fills its glossary, so the list stays in the page, out of sight; the reader
    // gets each definition from a "?" beside the word instead.
    assert.ok(post.getElementById("lv-glossary").closest("[hidden]"), "the viewer's glossary is hidden");
    assert.ok(post.querySelector("#lv-knobs .term-mark"), "the controls define their words in notes");
  });

  test("the post offers no visible file picker", () => {
    // Visitors see only the published maps. The viewer's script still needs its file input, so the
    // input stays in the page, out of sight.
    const pickers = post.querySelectorAll('input[type="file"]');
    assert.deepEqual(
      pickers.map((input) => input.getAttribute("id")),
      ["lv-file"],
    );
    assert.ok(pickers[0].closest("[hidden]"), "the picker is hidden");
  });

  test("every bundle holds only 2-D map positions, classes, answers and layer scores", () => {
    // The study's maps may be published, but never the scans behind them: no 3-D point, no object
    // id or dataset index, no file path or link, and nothing marked as data not to publish. Besides
    // the class, an object row may carry the network's answer, which the object map outlines.
    assert.ok(bundleNames.length > 0, "the post has bundles");
    for (const name of bundleNames) {
      const bundle = JSON.parse(read(`${bundleFolder}/${name}`));
      assert.equal(bundle.format, "pointcloud-xai-layers", name);
      assert.equal(bundle.source, "published", name);
      assert.deepEqual(keysOf(bundle), ALLOWED_KEYS.bundle, name);
      for (const style of bundle.classes) assert.deepEqual(keysOf(style), ALLOWED_KEYS.class, name);
      const positionKeys = bundle.layers.flatMap((layer) => {
        assert.deepEqual(keysOf(layer), ALLOWED_KEYS.layer, name);
        return bundle.states.map((state) => {
          assert.deepEqual(keysOf(layer[state]), ALLOWED_KEYS.side, name);
          return layer[state].positions;
        });
      });
      // Every packed array is either a map (x, y per object), or the class or answer of every object.
      const expected = new Map([[bundle.labels, [bundle.objects]]]);
      if (bundle.predicted) expected.set(bundle.predicted, [bundle.objects]);
      for (const key of positionKeys) expected.set(key, [bundle.objects, 2]);
      assert.deepEqual(Object.keys(bundle.arrays).sort(), [...expected.keys()].sort(), name);
      for (const [key, entry] of Object.entries(bundle.arrays)) {
        assert.deepEqual(keysOf(entry), ALLOWED_KEYS.array, `${name} ${key}`);
        assert.deepEqual(entry.shape, expected.get(key), `${name} ${key}`);
      }
      const { arrays, ...described } = bundle;
      assert.doesNotMatch(JSON.stringify(described), /https?:|www\.|\/|\\|\.h5|\.npy|index|path|url/i, name);
    }
  });

  test("the provenance note matches the served viewer and bundles", () => {
    // Anyone can tell which build of the layer viewer the post runs, and which maps it reads.
    const viewer = read(`${viewerFolder}/layers.js`);
    assert.match(provenance, new RegExp(`SHA-256 \`${sha256(viewer)}\``));
    assert.match(provenance, new RegExp(`Size: ${viewer.length} bytes`));
    assert.match(provenance, /commit `[0-9a-f]{7,40}`/);
    for (const name of bundleNames) {
      const bytes = read(`${bundleFolder}/${name}`);
      assert.ok(
        provenance.includes(`\`${name}\`: ${bytes.length} bytes; SHA-256 \`${sha256(bytes)}\``),
        name,
      );
    }
  });

  test("the viewer is served as its built script alone, with no source map", () => {
    // Only the minified viewer and its provenance note are published, not the project's sources.
    assert.deepEqual(listSiteFiles(viewerFolder).sort(), [
      `${viewerFolder}/README.md`,
      `${viewerFolder}/layers.js`,
    ]);
    assert.doesNotMatch(read(`${viewerFolder}/layers.js`).toString("utf8"), /sourceMappingURL/);
  });
});
