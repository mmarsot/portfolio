# Pipeline explorer

Built output, not source: do not edit these files by hand.

- `viewer.js`: the static 3D viewer of the pointcloud-xai explorer, as one
  minified ES module with three.js inside. The post
  `blog/point-cloud-classifier-part-1/` loads it through
  `assets/js/pipeline-steps.js`; it reads only the bundles in the post's
  `bundles/blog/` folder, with a same-origin `fetch`. The post's
  Content-Security-Policy makes the browser refuse other origins.
- `THIRD_PARTY_NOTICES.txt`: the licence of what the viewer bundles.

## Provenance

- Source: the repository `mmarsot/pointcloud-xai`, folder `web/`, commit `2426f80`.
- Built with: `npm ci --ignore-scripts` then `node build.mjs` in that folder
  (esbuild 0.28.2, minified, no source map). `viewer.js` and the published
  bundles are copied from its `dist/` folder.
- Size: 581825 bytes; SHA-256 `c247aa0fbc4e30a7c83e69731dd01202474eb009cdf435fc66e56c4a6e3dd44e`.
- Bundled packages: `three`.
- Bundles: `chair.json`, `mug.json` and `table.json`, from
  `python -m pointcloud_xai.explore synthetic` at the same commit. They are
  synthetic objects built from solids, never dataset points.
  - `chair.json`: 2078986 bytes; SHA-256 `2217e4ea754a2c26a3d7467f5905d65a5fe2107e089d291f698e4badfed6341a`
  - `mug.json`: 2187299 bytes; SHA-256 `b530ca876c149c4114f68e38e59c139cc6636d8aa8945d41c1dd18ead756ca58`
  - `table.json`: 2029056 bytes; SHA-256 `68fb6670ba142ab8f98b59e8b17864ba39640260cb1ed8c9db4e5203d722152f`

## Pending change for the next rebuild

The post defines "normal" as "the vector orthogonal to the surface at a point: which way that
bit of surface faces." (reworded in review); the viewer's hidden glossary still says "the
direction perpendicular to the surface". At the next rebuild, take the post's wording into the
viewer's glossary, then delete the `REWORDED` entry in `tests/pipeline-steps.test.mjs`.
