/**
 * The entry points tools/build-detector.mjs bundles from the private
 * checkout, written here so the checkout stays read-only. Each imports the
 * extension's own modules and exports a small interface for the try-it box.
 */

// The rule settings both bundles read (categories, numbered placeholders,
// address countries, custom API-key patterns), with the extension's defaults.
// A setting left out keeps its default; unknown countries are dropped.
const ruleSettings = `
export const categories = [...CATEGORIES];
export const addressCountries = [...SUPPORTED_ADDRESS_COUNTRIES];

export function defaultSettings() {
  return {
    categories: { ...DEFAULT_CONFIG.categories },
    pseudonymization: DEFAULT_CONFIG.pseudonymization,
    addressCountries: [...DEFAULT_CONFIG.addressCountries],
    apiProviders: { custom: DEFAULT_CONFIG.apiProviders.custom.map(({ name, pattern }) => ({ name, pattern })) },
  };
}

function ruleConfig(settings = {}) {
  const defaults = defaultSettings();
  const custom = settings.apiProviders?.custom ?? defaults.apiProviders.custom;
  return {
    ...DEFAULT_CONFIG,
    categories: { ...defaults.categories, ...settings.categories },
    pseudonymization: settings.pseudonymization ?? defaults.pseudonymization,
    addressCountries: (settings.addressCountries ?? defaults.addressCountries).filter((country) =>
      addressCountries.includes(country),
    ),
    apiProviders: { custom: custom.map(({ name, pattern }) => ({ name: String(name).trim(), pattern: String(pattern) })) },
  };
}

// Each check is its own conversation, so numbered placeholders start at 1.
let checks = 0;
export async function redact(text) {
  const result = await module.redactText(text, { conversation: "check-" + ++checks });
  return {
    redacted: result.redacted ?? text,
    aiCheck: result.aiCheck,
    findings: result.spans.map((span) => ({
      start: span.start,
      end: span.end,
      label: span.label,
      redacted: span.redacted,
      replacement: replacementOf(span),
    })),
  };
}
`;

/**
 * The extension's redaction module with the rules engine only: no model,
 * worker or weights are bundled, and Private AI stays off.
 * @param {string} commit - the source commit, recorded as the module's version.
 */
export const rulesEntry = (commit) => `
import { CATEGORIES, DEFAULT_CONFIG, SUPPORTED_ADDRESS_COUNTRIES } from "./src/config/config";
import { toRedactionConfig } from "./src/redaction/config";
import { createRedactionModule } from "./src/redaction/module";
import { replacementOf } from "./src/redaction/numbering";
import { rulesEngine } from "./src/detection/rules-engine";

const module = createRedactionModule({
  info: { name: "insusty-prompt-coach", version: ${JSON.stringify(commit)} },
  rules: rulesEngine,
});
${ruleSettings}
export function configure(settings = {}) {
  module.configure(toRedactionConfig(ruleConfig(settings)));
}
`;

/**
 * The same module with Private AI on: the rules, then the extension's
 * default on-device model (GLiNER2) over its default custom label, on
 * onnxruntime-web. The model files are not bundled: loadModel() downloads
 * them from modelHost, the pinned Hugging Face folder the extension uses,
 * with the fetch and cache the page passes, and checks each against the hash
 * the extension pins. onnxruntime-web's WebAssembly file is served beside
 * the bundle, so no CDN is ever asked for it.
 * @param {string} commit - the source commit, recorded as the module's version.
 * @param {string} modelHost - the extension's DEFAULT_MODEL_HOST.
 */
export const privateAiEntry = (commit, modelHost) => `
import * as ort from "onnxruntime-web";
import { DebertaV2Tokenizer } from "@huggingface/transformers";
import { CATEGORIES, DEFAULT_CONFIG, SUPPORTED_ADDRESS_COUNTRIES, defaultLabels } from "./src/config/config";
import { createNodeRedactionModule, toRedactionConfig } from "./src/redaction/node";
import { replacementOf } from "./src/redaction/numbering";
import { DEFAULT_SLM_MODEL_ID, slmModel } from "./src/private-ai/on-device/slm-models";

ort.env.wasm.wasmPaths = new URL("./", import.meta.url).href;

export const modelHost = ${JSON.stringify(modelHost)};
const catalogEntry = slmModel(DEFAULT_SLM_MODEL_ID);
export const model = { id: catalogEntry.id, name: catalogEntry.label, bytes: catalogEntry.downloadBytes.q8 };
export const labels = defaultLabels().map(({ name, label, prompt, examples }) => ({ name, label, prompt, examples: [...examples] }));

let environment;
const module = createNodeRedactionModule({
  info: { name: "insusty-prompt-coach", version: ${JSON.stringify(commit)} },
  spans: async () => {
    if (!environment) throw new Error("The model was not loaded: call loadModel() first.");
    return environment;
  },
});
${ruleSettings}
export function configure(settings = {}) {
  module.configure(
    toRedactionConfig({ ...ruleConfig(settings), localAi: { ...DEFAULT_CONFIG.localAi, enabled: true, rules: defaultLabels() } }),
  );
}

export async function loadModel({ fetch, cache }) {
  environment = {
    ort,
    tokenizer: (json, config) => {
      const tokenizer = new DebertaV2Tokenizer(json, config);
      return { encode: (text) => tokenizer.encode(text, { add_special_tokens: false }) };
    },
    host: modelHost,
    fetch,
    ...(cache ? { cache } : {}),
  };
  configure();
  return module.prepare();
}
`;
