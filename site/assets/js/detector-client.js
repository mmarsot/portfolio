/**
 * The page's side of the detector worker (./detector-worker.js). Each check
 * gets a time limit: a custom pattern that backtracks catastrophically would
 * otherwise run for minutes, so past the limit the worker is terminated, which
 * stops even a regular expression mid-match, and the next check starts a new
 * one. The page's main thread never runs the detector, so it never freezes.
 */

/** Why a check failed: "timeout" (stopped after the limit), "unavailable" (the detector did not load) or "failed". */
export class DetectorError extends Error {
  constructor(reason, message) {
    super(message);
    this.name = "DetectorError";
    this.reason = reason;
  }
}

/**
 * @param {object} options
 * @param {() => { postMessage: Function, terminate: Function, addEventListener: Function }} options.startWorker -
 *   starts a detector worker; the browser's Worker, or an adapter in the tests.
 * @param {number} [options.checkTimeoutMs] - longest a check may run before the worker is stopped.
 * @param {number} [options.loadTimeoutMs] - longest the detector may take to load.
 */
export function createDetector({ startWorker, checkTimeoutMs = 3000, loadTimeoutMs = 30000 }) {
  let current;
  let nextId = 0;

  /** Terminates a worker and fails everything still waiting on it. */
  function stop(session, error) {
    if (session.stopped) return;
    session.stopped = true;
    if (current === session) current = undefined;
    clearTimeout(session.loadTimer);
    session.worker.terminate();
    session.failLoad(error);
    for (const job of session.pending.values()) job.reject(error);
    session.pending.clear();
  }

  function start() {
    const unavailable = new DetectorError("unavailable", "The detector could not be loaded.");
    const session = { worker: startWorker(), pending: new Map(), stopped: false };
    session.ready = new Promise((resolve, reject) => {
      session.failLoad = reject;
      session.loadTimer = setTimeout(() => stop(session, unavailable), loadTimeoutMs);
      session.worker.addEventListener("message", ({ data }) => {
        if (data.ready) {
          clearTimeout(session.loadTimer);
          resolve(data);
          return;
        }
        const job = session.pending.get(data.id);
        session.pending.delete(data.id);
        if (data.error === undefined) job?.resolve(data.result);
        else job?.reject(new DetectorError("failed", data.error));
      });
      session.worker.addEventListener("error", () => stop(session, unavailable));
    });
    return session;
  }

  /** Gives a job its own time limit from the moment it is posted to the session's worker. */
  function dispatch(session, job) {
    session.pending.set(job.id, job);
    session.ready.then(
      () => {
        if (session.stopped) return;
        job.timer = setTimeout(() => expire(session, job), checkTimeoutMs);
        session.worker.postMessage({ id: job.id, text: job.text, settings: job.settings });
      },
      () => {},
    );
  }

  /** Stops the worker of a slow check, fails that check alone and replays the checks queued behind it on a fresh worker. */
  function expire(session, slowJob) {
    const waiting = [...session.pending.values()].filter((job) => job !== slowJob);
    session.pending.clear();
    for (const job of waiting) clearTimeout(job.timer);
    stop(session, new DetectorError("timeout", `The check took longer than ${checkTimeoutMs / 1000} s.`));
    slowJob.reject(new DetectorError("timeout", `The check took longer than ${checkTimeoutMs / 1000} s.`));
    if (waiting.length === 0) return;
    load();
    for (const job of waiting) dispatch(current, job);
  }

  /** Starts the worker if none runs, and waits until its detector has loaded. */
  function load() {
    current ??= start();
    return current.ready;
  }

  return {
    /** @returns {Promise<{ categories: string[], addressCountries: string[], defaults: object }>} what the detector offers. */
    load,

    /**
     * Redacts a text under the given settings (the shape of the bundle's defaultSettings()).
     * @returns {Promise<{ redacted: string, findings: object[] }>} rejects with a DetectorError.
     */
    async check(text, settings) {
      await load();
      const session = current;
      if (!session) throw new DetectorError("failed", "The detector was stopped; try again.");
      return new Promise((resolve, reject) => {
        const job = { id: ++nextId, text, settings };
        const settle = (finish) => (value) => {
          clearTimeout(job.timer);
          finish(value);
        };
        job.resolve = settle(resolve);
        job.reject = settle(reject);
        dispatch(session, job);
      });
    },
  };
}
