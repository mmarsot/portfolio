/**
 * Helpers shared by the site tests: find the published pages and read the
 * links and resource references out of them, the way a browser would see them.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "node-html-parser";

/** Absolute path of the folder GitHub Pages publishes. */
export const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../site");

/**
 * Lists every file under a folder of the site, as paths relative to the site root.
 * @param {string} folder - folder relative to the site root ("" for the root).
 * @returns {string[]} file paths with forward slashes, e.g. "projects/x/index.html".
 */
export function listSiteFiles(folder = "") {
  return readdirSync(path.join(siteRoot, folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(siteRoot, path.join(entry.parentPath, entry.name)))
    .map((relativePath) => relativePath.split(path.sep).join("/"));
}

/** @returns {string[]} every HTML page of the site, relative to the site root. */
export function listPages() {
  return listSiteFiles().filter((file) => file.endsWith(".html"));
}

/**
 * Parses one page of the site.
 * @param {string} page - page path relative to the site root.
 * @returns {import("node-html-parser").HTMLElement} the parsed document.
 */
export function readPage(page) {
  return parse(readFileSync(path.join(siteRoot, page), "utf8"));
}

/**
 * Every URL a page links to or loads, with the attribute it came from.
 * @param {import("node-html-parser").HTMLElement} document - a parsed page.
 * @returns {{ tag: string, attribute: string, url: string }[]} references in document order.
 */
export function listReferences(document) {
  const urlAttributes = ["href", "src", "srcset", "action", "poster", "data"];
  const references = [];
  for (const element of document.querySelectorAll("*")) {
    for (const attribute of urlAttributes) {
      const url = element.getAttribute(attribute);
      if (url !== undefined) {
        references.push({ tag: element.tagName.toLowerCase(), attribute, url: url.trim() });
      }
    }
  }
  return references;
}

/**
 * True when a URL points outside the site (another origin or a non-web scheme).
 * @param {string} url - an attribute value from a page.
 * @returns {boolean} whether the URL leaves the site.
 */
export function isExternal(url) {
  return /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("//");
}

/**
 * Resolves a site-relative URL found on a page to the file it serves, the way
 * GitHub Pages does: a URL ending in "/" serves that folder's index.html.
 * @param {string} page - the page the URL appears on, relative to the site root.
 * @param {string} url - a relative URL without query or fragment ("" means the page itself).
 * @returns {string | null} the target file relative to the site root, or null when
 *   the URL climbs above the site root (it would leave /portfolio/ once deployed).
 */
export function resolveToFile(page, url) {
  if (url === "") return page;
  const normalized = path.posix.normalize(path.posix.join(path.posix.dirname(page), decodeURIComponent(url)));
  const joined = normalized.replace(/\/$/, "");
  if (joined === ".." || joined.startsWith("../")) return null;
  const isFolder = url.endsWith("/") || url === "." || url.endsWith("/.") || joined === ".";
  if (!isFolder) return joined;
  return joined === "." ? "index.html" : `${joined}/index.html`;
}
