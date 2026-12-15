/**
 * Runs one of the site's workers (site/assets/js/detector-worker.js or
 * private-ai-worker.js) in a Node worker thread, behind the same small
 * interface as a browser Worker, so the tests drive them the way the page
 * does: through site/assets/js/detector-client.js or private-ai-client.js.
 *
 * With recordRequests, the thread's fetch records each request instead of
 * sending it, and answers with an empty JSON object: the tests see exactly
 * what the worker would ask the network for, and nothing leaves the machine.
 * With probes, the thread then tries those requests through the network APIs
 * the worker left in place, and reports which ones were refused.
 */
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { siteRoot } from "./site-files.mjs";

if (!isMainThread) {
  // Inside the thread: give the worker script the browser's self, postMessage and message events.
  globalThis.self = Object.assign(globalThis, {
    postMessage: (data) => parentPort.postMessage({ data }),
    addEventListener: (type, listener) => parentPort.on(type, (data) => listener({ data })),
  });
  if (workerData.recordRequests) {
    globalThis.fetch = async (input, init = {}) => {
      const request = new Request(input, init);
      parentPort.postMessage({
        request: {
          url: request.url,
          method: request.method,
          body: init.body === undefined ? "" : String(init.body),
        },
      });
      return new Response("{}", { status: 200, headers: { "content-length": "2" } });
    };
  }
  await import(workerData.module);
  for (const probe of workerData.probes ?? []) {
    try {
      if (probe.api === "fetch") await self.fetch(probe.url, probe.init);
      else new self[probe.api](probe.url);
      parentPort.postMessage({ probe: { ...probe, refused: false } });
    } catch (error) {
      parentPort.postMessage({ probe: { ...probe, refused: true, message: error.message } });
    }
  }
}

/**
 * Starts a site worker; the startWorker option of createDetector or createPrivateAi.
 * @param {string} file - the worker's path under site/assets/js/.
 * @param {object} [options]
 * @param {(request: { url: string, method: string, body: string }) => void} [options.onRequest] -
 *   with it, every fetch the worker makes is recorded and answered locally.
 * @param {{ api: string, url: string, init?: object }[]} [options.probes] - requests to try once the worker has loaded.
 * @param {(probe: object) => void} [options.onProbe] - gets each probe with refused (and the error message).
 */
export function startSiteWorker(file, { onRequest, probes, onProbe } = {}) {
  const module = pathToFileURL(path.join(siteRoot, "assets/js", file)).href;
  const worker = new Worker(new URL(import.meta.url), {
    workerData: { module, recordRequests: Boolean(onRequest), probes },
  });
  if (onRequest) worker.on("message", (message) => message.request && onRequest(message.request));
  if (onProbe) worker.on("message", (message) => message.probe && onProbe(message.probe));
  return {
    postMessage: (data) => worker.postMessage(data),
    terminate: () => worker.terminate(),
    addEventListener: (type, listener) => {
      worker.on(
        type,
        type === "message" ? (message) => "data" in message && listener({ data: message.data }) : listener,
      );
      // After each listener, since adding one holds the process open again:
      // a running worker must not keep the tests from ending.
      worker.unref();
    },
  };
}

/** Starts the detector worker; the startWorker option of createDetector. */
export const startDetectorWorker = () => startSiteWorker("detector-worker.js");
