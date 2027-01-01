// The address check (guard L4): the assistant may mail an outside address only when the user's
// own question names it. It never reads the mail. Ports requested_recipient_step.py.
import { pythonPattern } from "../python/text.js";

const escapeForPattern = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whether the question holds the address as a whole, not as part of a longer one. */
export function namesAddress(question, address) {
  const pattern = `(?<![\\w.+-])${escapeForPattern(address)}(?![\\w-]|\\.\\w)`;
  return pythonPattern(pattern, "i").test(question);
}
