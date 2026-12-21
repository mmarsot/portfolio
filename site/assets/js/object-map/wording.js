/**
 * The post names the two networks by their encoder, "frozen encoder" and "fine-tuned encoder":
 * two networks side by side, not one network at two times. The pinned layer viewer
 * (../pointcloud-layers/) writes "before" and "after" fine-tuning into its controls, notes, labels
 * and stats, and must not be edited, so this rewrites its words in the page, each time the viewer
 * writes them.
 */

/** Each rewrite, in order: the viewer's phrase and the post's. */
const REWRITES = [
  [/switching between before and after fine-tuning/g, "switching between the two encoders"],
  [/\bBefore fine-tuning\b/g, "Frozen encoder"],
  [/\bAfter fine-tuning\b/g, "Fine-tuned encoder"],
  [/\bbefore fine-tuning and after fine-tuning\b/g, "frozen and fine-tuned encoder"],
  [/\bbefore fine-tuning\b/g, "frozen encoder"],
  [/\bafter fine-tuning\b/g, "fine-tuned encoder"],
  [/, before$/g, ", frozen"],
  [/, after$/g, ", fine-tuned"],
];

/**
 * The post's wording of one of the viewer's texts.
 * @param {string} text - a text the viewer wrote.
 * @returns {string} the same text, naming the networks by their frozen or fine-tuned encoder.
 */
export function reword(text) {
  return REWRITES.reduce((result, [phrase, words]) => result.replace(phrase, words), text);
}

/** Rewrites every text and label under a node; a text already in the post's words is left alone. */
function rewordUnder(node) {
  const walker = node.ownerDocument.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    const words = reword(text.data);
    if (words !== text.data) text.data = words;
  }
  for (const element of node.querySelectorAll("[aria-label]")) {
    const label = element.getAttribute("aria-label");
    const words = reword(label);
    if (words !== label) element.setAttribute("aria-label", words);
  }
}

/**
 * Keeps the viewer under a root in the post's words, now and after every change it makes.
 * @param {Element} root - the layer viewer's root.
 */
export function rewordViewer(root) {
  rewordUnder(root);
  // A rewrite changes nothing the second time, so the observer does not wake itself for ever.
  new MutationObserver(() => rewordUnder(root)).observe(root, {
    subtree: true,
    childList: true,
    characterData: true,
    attributeFilter: ["aria-label"],
  });
}
