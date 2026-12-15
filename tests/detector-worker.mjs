/**
 * Runs the site's detector worker (site/assets/js/detector-worker.js) in a
 * Node worker thread, behind the same small interface as a browser Worker,
 * so the tests drive the try-it box's detector the way the page does: through
 * site/assets/js/detector-client.js, time limit included.
 */
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { siteRoot } from "./site-files.mjs";

if (!isMainThread) {
  // Inside the thread: give the worker script the browser's self.postMessage and message events.
  globalThis.self = {
    postMessage: (data) => parentPort.postMessage(data),
    addEventListener: (type, listener) => parentPort.on(type, (data) => listener({ data })),
  };
  await import(workerData.module);
}

/** Starts the detector worker; the startWorker option of createDetector. */
export function startDetectorWorker() {
  const module = pathToFileURL(path.join(siteRoot, "assets/js/detector-worker.js")).href;
  const worker = new Worker(new URL(import.meta.url), { workerData: { module } });
  return {
    postMessage: (data) => worker.postMessage(data),
    terminate: () => worker.terminate(),
    addEventListener: (type, listener) => {
      worker.on(type, type === "message" ? (data) => listener({ data }) : listener);
      // After each listener, since adding one holds the process open again:
      // a running worker must not keep the tests from ending.
      worker.unref();
    },
  };
}
