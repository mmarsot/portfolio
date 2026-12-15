/**
 * Runs the extension's private AI, its on-device model, for the try-it box
 * (./private-ai/private-ai.min.js, built output). The page starts this worker
 * only after the visitor chooses to download the model (./private-ai-client.js).
 *
 * What may go over the network is fixed here, whatever code asks: GET
 * requests, without a body, for the model files in the pinned Hugging Face
 * folder the bundle names (modelHost) and for the bundle's own files on this
 * site. Every other request, and every other network API, is refused, so the
 * visitor's text, which only ever reaches the model inside this worker, cannot
 * be sent anywhere.
 *
 * Messages in: { load: cacheName }, then { id, text, settings } for each
 * check. Messages out: { progress: { loaded, total, saved } } while the model
 * loads, then { loaded } or { loadError }; { id, result } or { id, error }.
 */
import { configure, loadModel, model, modelHost, redact } from "./private-ai/private-ai.min.js";

const bundleFolder = new URL("./private-ai/", import.meta.url).href;
const realFetch = self.fetch.bind(self);

/** Refuses a request unless it reads a model file or a file of the bundle. */
function allowedRequest(input, init = {}) {
  const request = new Request(input, init);
  const allowed =
    request.method === "GET" &&
    init.body === undefined &&
    (request.url.startsWith(modelHost) || request.url.startsWith(bundleFolder));
  if (!allowed)
    throw new Error(`Refused a ${request.method} request to ${request.url}: only the model is downloaded.`);
  return request.url;
}

// Model files are not kept in the HTTP cache as well as in the model cache below.
self.fetch = async (input, init) =>
  realFetch(allowedRequest(input, init), {
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
for (const api of ["XMLHttpRequest", "WebSocket", "EventSource", "importScripts"]) {
  if (api in self)
    self[api] = () => {
      throw new Error(`${api} is not available to the model.`);
    };
}

/** Reports the bytes read so far, at most a few times a second. */
function progressReporter() {
  let loaded = 0;
  let saved = 0;
  let lastPost = 0;
  const post = (force) => {
    if (!force && performance.now() - lastPost < 200) return;
    lastPost = performance.now();
    self.postMessage({ progress: { loaded: loaded + saved, total: model.bytes, saved } });
  };
  return {
    downloaded(bytes) {
      loaded += bytes;
      // The last bytes are always reported, so the page can say the model is being prepared.
      post(loaded + saved >= model.bytes);
    },
    fromCache(bytes) {
      saved += bytes;
      post(true);
    },
  };
}

/** A model file fetch that counts the bytes as they arrive. */
const countingFetch = (progress) => async (url) => {
  const response = await self.fetch(url);
  if (!response.body) return response;
  const counter = new TransformStream({
    transform(chunk, controller) {
      progress.downloaded(chunk.byteLength);
      controller.enqueue(chunk);
    },
  });
  return new Response(response.body.pipeThrough(counter), {
    status: response.status,
    headers: response.headers,
  });
};

/**
 * The model files kept in Cache Storage under the bundle's key (file name and
 * pinned hash), so the next visit reads them from this browser. The request
 * URLs are only keys: they are never fetched.
 */
function modelCache(name, progress) {
  if (!self.caches) return undefined;
  const keyRequest = (key) => new Request(new URL(`model-cache/${encodeURIComponent(key)}`, bundleFolder));
  return {
    async get(key) {
      const response = await (await caches.open(name)).match(keyRequest(key));
      if (!response) return undefined;
      const bytes = new Uint8Array(await response.arrayBuffer());
      progress.fromCache(bytes.length);
      return bytes;
    },
    async put(key, bytes) {
      await (await caches.open(name)).put(keyRequest(key), new Response(bytes));
    },
  };
}

let loaded = false;

self.addEventListener("message", async ({ data }) => {
  if (data.load !== undefined) {
    try {
      const progress = progressReporter();
      const report = await loadModel({
        fetch: countingFetch(progress),
        cache: modelCache(data.load, progress),
      });
      loaded = true;
      // Marks the saved model complete, so the page can say the next load needs no download.
      await self.caches
        ?.open(data.load)
        .then((cache) =>
          cache.put(new URL("model-cache/complete", bundleFolder).href, new Response(String(model.bytes))),
        )
        .catch(() => {});
      self.postMessage({ loaded: report });
    } catch (error) {
      self.postMessage({ loadError: String(error?.message ?? error) });
    }
    return;
  }
  try {
    if (!loaded) throw new Error("The model is not loaded.");
    // Applied before every check, so the result always follows the panel's current settings.
    configure(data.settings);
    self.postMessage({ id: data.id, result: await redact(data.text) });
  } catch (error) {
    self.postMessage({ id: data.id, error: String(error?.message ?? error) });
  }
});
