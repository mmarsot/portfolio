/**
 * Private AI checks: the try-it box can run the extension's on-device model,
 * but only on a device that can, only after the visitor chooses to download
 * it, and without the visitor's text ever leaving the browser. The model
 * itself (267 MB) is never downloaded here: the worker's fetch is recorded and
 * answered locally, so a load fails at the extension's pinned hash check.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { startSiteWorker } from "./detector-worker.mjs";
import { siteRoot } from "./site-files.mjs";

const siteModule = (file) => import(pathToFileURL(path.join(siteRoot, file)).href);
const { CACHE_NAME, createPrivateAi, privateAiSupport } = await siteModule("assets/js/private-ai-client.js");
const { DEFAULT_LABEL, MODEL } = await siteModule("assets/js/try-it-private-ai.js");
const bundle = await siteModule("assets/js/private-ai/private-ai.min.js");

/** A browser's globals: a laptop by default, as Chrome reports one. */
const browser = ({
  mobile = false,
  pointer = "fine",
  deviceMemory = 8,
  simd = true,
  worker = true,
} = {}) => ({
  navigator: { userAgentData: { mobile }, deviceMemory },
  matchMedia: (query) => ({
    matches:
      query === "(pointer: coarse)"
        ? pointer === "coarse"
        : query === "(any-pointer: fine)" && pointer === "fine",
  }),
  WebAssembly: { validate: (bytes) => simd && WebAssembly.validate(bytes) },
  Worker: worker ? function Worker() {} : undefined,
});

const SECRET_TEXT = "Ask Claire Dubois about the merger, card 4111 1111 1111 1111.";

describe("private AI", () => {
  test("the model is offered on laptops and desktops, and greyed out where it cannot run", () => {
    // Phones and touch-only tablets, browsers without WebAssembly SIMD or workers, and
    // devices reporting under 4 GB get the "Available in the extension only" section, with a reason.
    assert.deepEqual(privateAiSupport(browser()), { supported: true });
    assert.deepEqual(privateAiSupport(browser({ deviceMemory: undefined })), { supported: true });
    for (const device of [
      { mobile: true },
      { pointer: "coarse" },
      { simd: false },
      { worker: false },
      { deviceMemory: 2 },
    ]) {
      const support = privateAiSupport(browser(device));
      assert.equal(support.supported, false, JSON.stringify(device));
      assert.match(support.reason, /\.$/);
    }
  });

  test("the page describes the model and label the bundle really runs", () => {
    // The download button's size, the model name and the default label shown before the
    // bundle loads must match what loading it gives, or the visitor is told the wrong thing.
    assert.equal(MODEL.name, bundle.model.name);
    assert.equal(MODEL.megabytes, Math.round(bundle.model.bytes / 1e6));
    assert.deepEqual(DEFAULT_LABEL, bundle.labels[0]);
  });

  test("the model comes only from the extension's pinned Hugging Face folder", () => {
    // A pinned commit means the files cannot change under the page; their hashes are pinned too.
    assert.match(bundle.modelHost, /^https:\/\/huggingface\.co\/[\w.-]+\/[\w.-]+\/resolve\/[0-9a-f]{40}\/$/);
  });

  test("nothing is requested before the visitor opts in, and the text is never sent", async () => {
    // Creating the client starts nothing; a check before loading is refused without a
    // request; loading asks only for model files, by GET, with nothing of the text.
    const requests = [];
    let started = 0;
    const startWorker = () => {
      started += 1;
      return startSiteWorker("private-ai-worker.js", { onRequest: (request) => requests.push(request) });
    };
    const ai = createPrivateAi({ startWorker, caches: undefined });
    await assert.rejects(ai.check(SECRET_TEXT, {}), /not loaded/);
    assert.equal(started, 0, "no worker before the opt-in");

    const progress = [];
    await assert.rejects(
      ai.load((event) => progress.push(event)),
      /pinned hash/,
    );
    assert.equal(started, 1);
    assert.ok(requests.length > 0, "loading asks for the model");
    for (const request of requests) {
      assert.ok(request.url.startsWith(bundle.modelHost), request.url);
      assert.equal(request.method, "GET");
      assert.equal(request.body, "");
      assert.ok(!request.url.includes("Claire"), "the text is not in any request");
    }
    assert.ok(progress.every((event) => event.total === bundle.model.bytes));
    const afterLoad = requests.length;
    await assert.rejects(ai.check(SECRET_TEXT, {}), /not loaded/);
    assert.equal(requests.length, afterLoad, "a check sends nothing");
  });

  test("a model saved by an earlier version of the page is not offered, and its space is freed", async () => {
    // A returning visitor holds the first model: the page must say a download is needed, not
    // "Load the saved model", and must not leave hundreds of unused megabytes behind.
    const stored = new Map([["insusty-try-it-model-v1", { match: async () => new Response("446053793") }]]);
    const caches = {
      has: async (name) => stored.has(name),
      open: async (name) => stored.get(name),
      delete: async (name) => stored.delete(name),
    };
    const ai = createPrivateAi({ startWorker: () => assert.fail("nothing starts"), caches });
    assert.equal(await ai.saved(), false);
    assert.equal(stored.size, 0);
    stored.set(CACHE_NAME, { match: async () => new Response("266821329") });
    assert.equal(await ai.saved(), true, "the current model is still found and kept");
  });

  test("the model's worker refuses every request but a model file download", async () => {
    // Whatever code in the bundle asks, the worker lets out only GET requests for the
    // pinned model files and the bundle's own files: no POST, no other host, no socket.
    const attempts = [
      { api: "fetch", url: `${bundle.modelHost}x/manifest.json` },
      {
        api: "fetch",
        url: `${bundle.modelHost}x/manifest.json`,
        init: { method: "POST", body: SECRET_TEXT },
      },
      { api: "fetch", url: "https://example.com/collect" },
      { api: "fetch", url: `https://example.com/?q=${encodeURIComponent(SECRET_TEXT)}` },
      { api: "WebSocket", url: "wss://example.com/" },
      { api: "EventSource", url: "https://example.com/events" },
    ].filter((attempt) => attempt.api === "fetch" || attempt.api in globalThis);
    const results = await new Promise((resolve) => {
      const seen = [];
      const worker = startSiteWorker("private-ai-worker.js", {
        onRequest: () => {},
        probes: attempts,
        onProbe: (probe) => {
          seen.push(probe);
          if (seen.length === attempts.length) {
            worker.terminate();
            resolve(seen);
          }
        },
      });
      worker.addEventListener("message", () => {});
    });
    assert.deepEqual(
      results.map((result) => [result.api, result.url, result.init?.method ?? "GET", result.refused]),
      attempts.map((attempt, index) => [
        attempt.api,
        attempt.url,
        attempt.init?.method ?? "GET",
        index !== 0,
      ]),
    );
  });

  test("a model that stops after loading is reported, so the page can say AI redaction is off", async () => {
    // A check that never finishes is cut off by the time limit: the check fails, the model
    // is no longer ready and the page is told, instead of silently skipping the model.
    const listeners = {};
    const fakeWorker = {
      addEventListener: (type, listener) => (listeners[type] = listener),
      postMessage: (message) => {
        if (message.load) queueMicrotask(() => listeners.message({ data: { loaded: {} } }));
      },
      terminate: () => {},
    };
    const ai = createPrivateAi({ startWorker: () => fakeWorker, caches: undefined, checkTimeoutMs: 20 });
    const stops = [];
    ai.onStop = (error) => stops.push(error.message);
    await ai.load();
    assert.equal(ai.ready, true);
    await assert.rejects(ai.check("text", {}), /took longer/);
    assert.equal(ai.ready, false);
    assert.equal(stops.length, 1);
    await ai.load();
    ai.cancel();
    assert.equal(stops.length, 1, "unloading on purpose is not a failure");
  });
});
