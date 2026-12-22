/**
 * The page's side of the private AI worker (./private-ai-worker.js): whether
 * this device can run the model, and the model's load, checks and saved copy.
 * Nothing starts before load(), which the page calls only when the visitor
 * chooses to download the model, so until then the model costs nothing and
 * no request leaves for Hugging Face.
 */

/** The Cache Storage name of the saved model files; a new name would start a new download. */
export const CACHE_NAME = "insusty-try-it-model-v2";
/** Where earlier versions of this page saved a model it no longer uses (446 MB). */
const OLD_CACHE_NAMES = ["insusty-try-it-model-v1"];
/** Longest text the model checks: about 15 seconds of review on a laptop. */
export const AI_TEXT_LIMIT = 5000;
/** The worker writes this key once the saved model is complete. */
const SAVED_MARKER = new URL("./private-ai/model-cache/complete", import.meta.url).href;
/** A WebAssembly module with one SIMD instruction: it validates only where WebAssembly SIMD runs. */
const SIMD_PROBE = Uint8Array.of(
  0,
  97,
  115,
  109,
  1,
  0,
  0,
  0,
  1,
  5,
  1,
  96,
  0,
  1,
  123,
  3,
  2,
  1,
  0,
  10,
  10,
  1,
  8,
  0,
  65,
  0,
  253,
  15,
  253,
  98,
  11,
);

/**
 * Whether this device can run the model in the page. Phones and tablets
 * cannot (too little memory for a model this size); neither can a browser
 * without module workers or WebAssembly SIMD, nor a device that reports under
 * 4 GB of memory. A touch-only screen counts as a phone or tablet even when
 * the browser does not say it is mobile.
 * @param {object} [environment] - the browser's globals; the tests pass their own.
 * @returns {{ supported: true } | { supported: false, reason: string }}
 */
export function privateAiSupport(environment = globalThis) {
  const { navigator, matchMedia, WebAssembly, Worker } = environment;
  const matches = (query) => matchMedia?.(query).matches ?? false;
  if (navigator?.userAgentData?.mobile || (matches("(pointer: coarse)") && !matches("(any-pointer: fine)")))
    return {
      supported: false,
      reason: "This looks like a phone or tablet, which has too little memory for the model.",
    };
  if (typeof Worker !== "function")
    return { supported: false, reason: "This browser cannot run the model in the background of the page." };
  if (!WebAssembly?.validate?.(SIMD_PROBE))
    return { supported: false, reason: "This browser cannot run WebAssembly SIMD, which the model needs." };
  if (typeof navigator?.deviceMemory === "number" && navigator.deviceMemory < 4)
    return {
      supported: false,
      reason: "This device reports less than 4 GB of memory, too little for the model.",
    };
  return { supported: true };
}

/**
 * @param {object} options
 * @param {() => { postMessage: Function, terminate: Function, addEventListener: Function }} options.startWorker -
 *   starts a private AI worker; the browser's Worker, or an adapter in the tests.
 * @param {CacheStorage} [options.caches] - where the saved model is; absent, nothing is saved.
 * @param {number} [options.checkTimeoutMs] - longest a check may run before the model is stopped.
 */
export function createPrivateAi({ startWorker, caches = globalThis.caches, checkTimeoutMs = 60000 }) {
  let worker;
  let ready = false;
  let nextId = 0;
  const pending = new Map();
  let failLoad = () => {};
  let onStop = () => {};

  /** Stops the worker, so the model leaves memory, and fails what waits on it. */
  function stop(error) {
    worker?.terminate();
    worker = undefined;
    ready = false;
    failLoad(error);
    for (const job of pending.values()) job.reject(error);
    pending.clear();
  }

  /** Stops the loaded model because it failed, and tells whoever shows its state. */
  function fail(error) {
    const wasReady = ready;
    stop(error);
    if (wasReady) onStop(error);
  }

  return {
    /** Set to a function called with the error when a loaded model stops by itself: a check ran too long, or the worker crashed. */
    set onStop(callback) {
      onStop = callback;
    },

    /** True once the model is loaded and checks can run. */
    get ready() {
      return ready;
    },

    /**
     * Also frees the space of a model this page no longer uses, saved on an earlier visit.
     * @returns {Promise<boolean>} whether this browser holds a complete saved copy of the model.
     */
    async saved() {
      if (!caches) return false;
      for (const name of OLD_CACHE_NAMES) await caches.delete(name);
      if (!(await caches.has(CACHE_NAME))) return false;
      return Boolean(await (await caches.open(CACHE_NAME)).match(SAVED_MARKER));
    },

    /**
     * Starts the worker and loads the model: from the saved copy, or downloaded.
     * @param {(progress: { loaded: number, total: number, saved: number }) => void} onProgress
     * @returns {Promise<object>} the load report; rejects with the reason the model cannot run.
     */
    load(onProgress) {
      stop(new Error("A new load started."));
      const session = startWorker();
      worker = session;
      return new Promise((resolve, reject) => {
        failLoad = reject;
        session.addEventListener("message", ({ data }) => {
          if (data.progress) onProgress?.(data.progress);
          else if (data.loaded !== undefined) {
            ready = true;
            failLoad = () => {};
            resolve(data.loaded);
          } else if (data.loadError !== undefined) stop(new Error(data.loadError));
          else {
            const job = pending.get(data.id);
            pending.delete(data.id);
            if (data.error === undefined) job?.resolve(data.result);
            else job?.reject(new Error(data.error));
          }
        });
        session.addEventListener("error", (event) =>
          fail(new Error(event?.message || "The model stopped: this browser may be out of memory.")),
        );
        session.postMessage({ load: CACHE_NAME });
      });
    },

    /** Stops a load in progress, or unloads the model. */
    cancel() {
      stop(new Error("Stopped."));
    },

    /** Unloads the model and deletes the saved copy. */
    async remove() {
      stop(new Error("Stopped."));
      await caches?.delete(CACHE_NAME);
    },

    /**
     * Redacts a text with the rules and the model, under the Settings tab's settings.
     * @returns {Promise<{ redacted: string, aiCheck: string, findings: object[] }>}
     */
    check(text, settings) {
      if (!ready) return Promise.reject(new Error("The model is not loaded."));
      return new Promise((resolve, reject) => {
        const id = ++nextId;
        const timer = setTimeout(
          () => fail(new Error(`The AI check took longer than ${checkTimeoutMs / 1000} s and was stopped.`)),
          checkTimeoutMs,
        );
        const settle = (finish) => (value) => {
          clearTimeout(timer);
          finish(value);
        };
        pending.set(id, { resolve: settle(resolve), reject: settle(reject) });
        worker.postMessage({ id, text, settings });
      });
    },
  };
}
