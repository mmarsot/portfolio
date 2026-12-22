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

/** The only folders allowed to serve points of real scans. */
const SCAN_FOLDERS = [
  "blog/point-cloud-classifier-part-2/bundles/objects",
  "blog/point-cloud-classifier-part-3/bundles/objects",
];

/** A folder's notice opens with this title when its shapes are drawn by code, from no dataset. */
const MADE_UP_TITLE = /^# Made-up shapes: not from any dataset\n/;

/** Folders of the site that hold at least one point-cloud bundle. */
function bundleFolders() {
  const bundles = listSiteFiles("").filter((file) => file.endsWith(".pcv"));
  return [...new Set(bundles.map((file) => path.posix.dirname(file)))].sort();
}

/** The text of a bundle folder's notice; fails when the folder has none. */
function noticeOf(folder) {
  const noticePath = path.join(siteRoot, folder, "NOTICE.md");
  assert.ok(existsSync(noticePath), `${folder} holds .pcv bundles but no NOTICE.md`);
  return readFileSync(noticePath, "utf8");
}

/** Bundle folders whose notice does not declare made-up shapes: they hold real scans. */
function scanFolders() {
  return bundleFolders().filter((folder) => !MADE_UP_TITLE.test(noticeOf(folder)));
}

describe("dataset notices", () => {
  test("every folder of point bundles carries a notice with the dataset's terms", () => {
    // Anyone who downloads or reuses a bundle of points finds, in the same folder, that it is
    // ScanObjectNN-derived, follows the dataset's terms in their own words, points to the
    // dataset's official page and is not covered by any licence of this repository.
    // A folder of made-up shapes says so in its own notice instead, and is checked below.
    const folders = scanFolders();
    assert.ok(folders.length > 0, "the site serves point bundles of real scans");
    for (const folder of folders) {
      const notice = noticeOf(folder);
      assert.match(notice, /ScanObjectNN/, folder);
      assert.match(notice, /only for non-commercial research and\s+(>\s*)?educational purposes/, folder);
      assert.match(notice, /No licence of this repository covers them/, folder);
      assert.ok(notice.includes(DATASET_PAGE), `${folder}'s notice links the dataset's page`);
    }
  });

  test("a folder of made-up shapes says that none of its points is a scan", () => {
    // A reader who finds point bundles without the dataset's terms beside them can tell why:
    // the folder's notice states that the shapes are drawn by code and come from no dataset.
    // Only the posts that show real scans may serve them (SCAN_FOLDERS), so any other folder must say this.
    for (const folder of bundleFolders()) {
      if (SCAN_FOLDERS.includes(folder)) continue;
      const notice = noticeOf(folder);
      assert.match(
        notice,
        MADE_UP_TITLE,
        `${folder} is not the scans' folder, so it holds made-up shapes only`,
      );
      assert.match(notice, /No file\s+here holds a point of a scanned object/, folder);
    }
  });

  test("real scans are served only from the listed folders, each with the dataset's notice", () => {
    // Real points sit only where a post shows them on purpose; adding a folder means editing this list.
    assert.deepEqual(scanFolders(), [...SCAN_FOLDERS].sort());
  });

  test("the repository's README points to each folder's notice", () => {
    // A reader of the repository's front page learns which folders are outside its licence,
    // without having to come across each notice by chance.
    const readme = readFileSync(path.join(siteRoot, "..", "README.md"), "utf8");
    for (const folder of scanFolders()) {
      assert.ok(readme.includes(`site/${folder}/NOTICE.md`), `README.md names site/${folder}/NOTICE.md`);
    }
  });
});
