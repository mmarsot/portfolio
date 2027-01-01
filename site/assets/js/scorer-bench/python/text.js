// Text operations that behave as Python's do where JavaScript's own differ. The guards and the
// scorer are written in Python, and this page has to give the same verdicts.

/** The characters Python's str.split() treats as white space, for use inside a [...] class. */
const SPACE = "\\t-\\r\\x1c-\\x20\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
/** The characters Python's \w matches: letters and digits of any alphabet, and "_". */
const WORD = "\\p{L}\\p{N}_";

const SPACES = new RegExp(`[${SPACE}]+`, "u");
const LINE_BREAK = /\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/;

export const splitWords = (text) => text.split(SPACES).filter(Boolean);
export const splitLines = (text) => text.split(LINE_BREAK);

/**
 * Python's str.casefold(): the lower case, except for the characters in `table`, which the
 * workbench exports because JavaScript would lower them differently (a long s, ſ, becomes s).
 */
export function makeCasefold(table) {
  return (text) =>
    text
      .replace(/[^\x00-\x7f]/gu, (character) => table[character] ?? character.toLowerCase())
      .replace(/[A-Z]+/g, (run) => run.toLowerCase());
}

/** One escape of a Python pattern (the character after the backslash) as JavaScript writes it. */
function escape(character, inClass) {
  if (character === "s") return inClass ? SPACE : `[${SPACE}]`;
  if (character === "w") return inClass ? WORD : `[${WORD}]`;
  if (character === "d") return "\\p{Nd}";
  if (character === "b" && !inClass) {
    return `(?:(?<=[${WORD}])(?![${WORD}])|(?<![${WORD}])(?=[${WORD}]))`;
  }
  if (/[\p{L}\p{N}]/u.test(character)) return "\\" + character;
  // JavaScript's strict (u) mode refuses to escape punctuation that has no meaning there.
  return /[\^$\\.*+?()[\]{}|/]/.test(character) || (character === "-" && inClass)
    ? "\\" + character
    : character;
}

/** A Python `re` pattern as a JavaScript one, with \b, \w and \s reading Unicode as Python does. */
export function pythonPattern(source, flags = "") {
  let pattern = "";
  let inClass = false;
  for (let i = 0; i < source.length; i += 1) {
    const character = source[i];
    if (character === "\\") {
      pattern += escape(source[++i], inClass);
      continue;
    }
    if (character === "[" && !inClass) {
      inClass = true;
      pattern += source[i + 1] === "^" ? `[${source[++i]}` : "[";
      continue;
    }
    if (character === "]") inClass = false;
    pattern += character === "[" ? "\\[" : character;
  }
  return new RegExp(pattern, flags + "u");
}
