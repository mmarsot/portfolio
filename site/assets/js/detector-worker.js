/**
 * Runs the detector (./detector/detector.min.js, built output) off the page's
 * main thread. A visitor's custom pattern can backtrack for minutes on some
 * text; here it only blocks this worker, which the page stops after a time
 * limit (./detector-client.js), so the page itself never freezes.
 *
 * Messages in: { id, text, settings }. Messages out: first { ready, categories,
 * addressCountries, defaults } once the detector has loaded, then
 * { id, result } or { id, error } for each check.
 */
import { addressCountries, categories, configure, defaultSettings, redact } from "./detector/detector.min.js";

self.addEventListener("message", async ({ data }) => {
  try {
    // Applied before every check, so the result always follows the panel's current settings.
    configure(data.settings);
    self.postMessage({ id: data.id, result: await redact(data.text) });
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error?.message ?? error) });
  }
});

self.postMessage({ ready: true, categories, addressCountries, defaults: defaultSettings() });
