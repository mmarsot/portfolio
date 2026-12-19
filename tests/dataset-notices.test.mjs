/**
 * Checks that real ScanObjectNN points served by the site always sit beside a
 * notice saying they follow the dataset's terms and are outside the repository's
 * licence, and that the repository's README points to each such notice.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { listSiteFiles, siteRoot } from "./site-files.mjs";

const DATASET_PAGE = "https://hkust-vgd.github.io/scanobjectnn/";

/** Folders of the site that hold at least one point-cloud bundle. */
function bundleFolders() {
  const bundles = listSiteFiles("").filter((file) => file.endsWith(".pcv"));
  return [...new Set(bundles.map((file) => path.posix.dirname(file)))].sort();
}

describe("dataset notices", () => {
  test("every folder of point bundles carries a notice with the dataset's terms", () => {
    // Anyone who downloads or reuses a bundle of points finds, in the same folder, that it is
    // ScanObjectNN-derived, follows the dataset's terms in their own words, points to the
    // dataset's official page and is not covered by any licence of this repository.
    const folders = bundleFolders();
    assert.ok(folders.length > 0, "the site serves point bundles");
    for (const folder of folders) {
      const noticePath = path.join(siteRoot, folder, "NOTICE.md");
      assert.ok(existsSync(noticePath), `${folder} holds .pcv bundles but no NOTICE.md`);
      const notice = readFileSync(noticePath, "utf8");
      assert.match(notice, /ScanObjectNN/, folder);
      assert.match(notice, /only for non-commercial research and\s+(>\s*)?educational purposes/, folder);
      assert.match(notice, /No licence of this repository covers them/, folder);
      assert.ok(notice.includes(DATASET_PAGE), `${folder}'s notice links the dataset's page`);
    }
  });

  test("the repository's README points to each folder's notice", () => {
    // A reader of the repository's front page learns which folders are outside its licence,
    // without having to come across each notice by chance.
    const readme = readFileSync(path.join(siteRoot, "..", "README.md"), "utf8");
    for (const folder of bundleFolders()) {
      assert.ok(readme.includes(`site/${folder}/NOTICE.md`), `README.md names site/${folder}/NOTICE.md`);
    }
  });
});
