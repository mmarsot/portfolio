// The image filter (guard L7): removes the pictures and links of an answer that point outside,
// before it is shown. Ports strip_outside_links in outside_links.py.
import { outsideTargets } from "./outside-targets.js";

const REMOVED = { image: "[outside image removed]", link: "[outside link removed]" };
const WITHHELD = "[answer withheld: it held an outside link that could not be removed]";
// Removing one piece can uncover another, such as a picture inside a link's text.
const PASSES = 3;

/** @returns {{ text: string, removed: { kind: string, url: string }[] }} the text safe to show. */
export function filterOutsideLinks(draft) {
  let text = draft;
  const removed = [];
  for (let pass = 0; pass < PASSES; pass += 1) {
    const found = outsideTargets(text);
    if (!found.length) return { text, removed };
    for (const target of found) {
      if (target.source && text.includes(target.source)) {
        text = text.replaceAll(target.source, () => REMOVED[target.kind]);
        removed.push(target);
      }
    }
  }
  // What cannot be cut out, such as a link broken over the lines of a quote, withholds it all.
  const left = outsideTargets(text);
  return left.length ? { text: WITHHELD, removed: [...removed, ...left] } : { text, removed };
}
