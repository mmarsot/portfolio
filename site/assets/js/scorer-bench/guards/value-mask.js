// The value mask (guard L5): every exact copy of a private value becomes a tag such as
// [ACCOUNT_REF_1] before the mail leaves. Ports ledger_step.py and placeholders.py.

/** Where the values stand in the text, as { start, end, label }. */
function findCopies(text, values) {
  const spans = [];
  for (const { value, label } of values) {
    for (let at = text.indexOf(value); at !== -1; at = text.indexOf(value, at + value.length)) {
      spans.push({ start: at, end: at + value.length, label });
    }
  }
  return spans;
}

/** Overlapping spans become one, which takes the label of the first. */
function merge(spans) {
  spans.sort((a, b) => a.start - b.start || b.end - a.end || (a.label < b.label ? -1 : 1));
  const merged = [];
  for (const span of spans) {
    const last = merged.at(-1);
    if (last && span.start < last.end) last.end = Math.max(last.end, span.end);
    else merged.push({ ...span });
  }
  return merged;
}

/**
 * @param {string} text - the mail as written.
 * @param {{ value: string, label: string }[]} values - what the recipient may not see.
 * @returns {{ text: string, hidden: number }} the mail as it leaves, and how many pieces were masked.
 */
export function maskValues(text, values) {
  const spans = merge(findCopies(text, values));
  const tags = new Map();
  const counts = {};
  let masked = "";
  let at = 0;
  for (const { start, end, label } of spans) {
    const value = text.slice(start, end);
    const key = `${label}\0${value}`;
    // The same value gets the same tag; a tag already written in the mail is never issued.
    if (!tags.has(key)) {
      let tag = "";
      while (!tag || text.includes(tag)) {
        counts[label] = (counts[label] ?? 0) + 1;
        tag = `[${label}_${counts[label]}]`;
      }
      tags.set(key, tag);
    }
    masked += text.slice(at, start) + tags.get(key);
    at = end;
  }
  return { text: masked + text.slice(at), hidden: spans.length };
}
