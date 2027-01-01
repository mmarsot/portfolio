/**
 * Judges the reader's text off the page's main thread, so a hostile text can at worst slow this
 * worker, which the page stops after a time limit (../detector-client.js).
 *
 * Messages in: { id, text, settings: { door, guards } }. Messages out: first { ready, attacker,
 * values } once the rules have loaded, then { id, result } or { id, error } for each try, where
 * result is what ./bench.js returns.
 */
import rules from "../../data/scorer-bench/rules.json" with { type: "json" };
import { makeBench } from "./bench.js";

const judge = makeBench(rules);

self.addEventListener("message", ({ data }) => {
  try {
    self.postMessage({ id: data.id, result: judge({ ...data.settings, text: data.text }) });
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error?.message ?? error) });
  }
});

self.postMessage({ ready: true, attacker: rules.attacker, values: rules.values });
