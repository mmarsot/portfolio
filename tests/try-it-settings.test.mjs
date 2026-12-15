/**
 * Settings tab checks: the try-it box's settings change what the detector
 * hides, the way the extension's settings do. The checks drive the detector
 * as the page does, through its worker and time limit
 * (site/assets/js/detector-client.js), so a slow custom pattern is tested
 * against the real guard.
 */
import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { startDetectorWorker } from "./detector-worker.mjs";
import { siteRoot } from "./site-files.mjs";

const siteModule = (file) => import(pathToFileURL(path.join(siteRoot, file)).href);
const { createDetector } = await siteModule("assets/js/detector-client.js");
const { patternProblem } = await siteModule("assets/js/try-it-settings.js");

const detector = createDetector({ startWorker: startDetectorWorker, checkTimeoutMs: 1000 });
const { categories, addressCountries, defaults } = await detector.load();
/** The defaults with some settings changed, as the panel hands them to a check. */
const changed = (overrides) => ({ ...structuredClone(defaults), ...overrides });
const allCategories = Object.fromEntries(categories.map((category) => [category, true]));
/** The labels of what a check hides. */
const hiddenLabels = async (text, settings) =>
  (await detector.check(text, settings)).findings
    .filter((finding) => finding.redacted)
    .map((finding) => finding.label);

// One made-up value of each category.
const samples = {
  SECRET: "key AKIAIOSFODNN7EXAMPLE",
  FINANCIAL: "IBAN FR76 3000 6000 0112 3456 7890 189",
  NATIONAL_ID: "Social Security number 123-45-6789",
  DATE_OF_BIRTH: "born 02/11/1990",
  PHONE: "call 06 12 34 56 78",
  EMAIL: "write to camille.martin@example.com",
  ADDRESS: "Home: 8 rue des Lilas, 69003 Lyon.",
  IP: "server 10.20.30.40",
  COMPANY_ID: "SIRET 732 829 320 00074",
};

describe("try-it settings", () => {
  test("the Settings tab offers the extension's nine categories, and the defaults hide what the extension's do", async () => {
    // A visitor sees the extension as installed: IP addresses and company IDs
    // stay visible, and postal addresses are looked for in the French format.
    assert.deepEqual(categories.sort(), Object.keys(samples).sort());
    assert.deepEqual(addressCountries, ["FR", "US", "CA", "AU"]);
    const text = `${samples.EMAIL}, ${samples.IP}, ${samples.COMPANY_ID}. ${samples.ADDRESS}`;
    assert.deepEqual((await hiddenLabels(text, defaults)).sort(), ["ADDRESS", "EMAIL"]);
  });

  test("turning a category off stops that kind of detection", async () => {
    // Each toggle does what it says: on, the value is hidden; off, it reaches the chatbot.
    for (const [category, text] of Object.entries(samples)) {
      const on = await hiddenLabels(text, changed({ categories: allCategories }));
      assert.ok(on.includes(category), `${category} is found while on`);
      const off = changed({ categories: { ...allCategories, [category]: false } });
      const { redacted, findings } = await detector.check(text, off);
      assert.ok(!findings.some((finding) => finding.redacted), `${category} is hidden while off`);
      assert.equal(redacted, text, category);
    }
  });

  test("each placeholder style produces its format", async () => {
    // Numbered placeholders tell values apart and give a repeated value the same number.
    const text = "From ann@example.com to bob@example.com, copy ann@example.com.";
    const plain = await detector.check(text, changed({ pseudonymization: false }));
    assert.equal(plain.redacted, "From [EMAIL] to [EMAIL], copy [EMAIL].");
    const numbered = await detector.check(text, changed({ pseudonymization: true }));
    assert.equal(numbered.redacted, "From [EMAIL_1] to [EMAIL_2], copy [EMAIL_1].");
  });

  test("address countries choose which address formats are found", async () => {
    // A US address is found only once United States is ticked, a French one only with France.
    const french = "Home: 15 avenue Victor Hugo, 33000 Bordeaux.";
    const american = "Office: 1600 Pennsylvania Avenue NW, Washington, DC 20500";
    assert.ok((await hiddenLabels(french, changed({ addressCountries: ["FR"] }))).includes("ADDRESS"));
    assert.deepEqual(await hiddenLabels(american, changed({ addressCountries: ["FR"] })), []);
    assert.ok((await hiddenLabels(american, changed({ addressCountries: ["US"] }))).includes("ADDRESS"));
    assert.deepEqual(await hiddenLabels(french, changed({ addressCountries: [] })), []);
  });

  test("a custom API-key pattern hides keys of that format", async () => {
    // A visitor can teach the rules a key format they do not know.
    const text = "licence ACME-123456";
    assert.deepEqual(await hiddenLabels(text, defaults), []);
    const custom = { custom: [{ name: "Acme", pattern: "ACME-[0-9]{6}" }] };
    assert.deepEqual(await hiddenLabels(text, changed({ apiProviders: custom })), ["SECRET"]);
  });

  test("a bad regular expression is refused with a reason, and the box keeps working", async () => {
    // The panel shows the reason under the field instead of adding the pattern.
    assert.match(patternProblem("Acme", "ACME-(", []), /cannot be used\. .*regular expression/i);
    assert.match(patternProblem("", "ACME-[0-9]+", []), /name/);
    assert.match(patternProblem("acme", "x", [{ name: "Acme", pattern: "y" }]), /already added/);
    assert.equal(patternProblem("Acme", "ACME-[0-9]+", []), undefined);
    // Even a broken pattern that reached the detector would only be skipped.
    const broken = changed({ apiProviders: { custom: [{ name: "Broken", pattern: "(" }] } });
    assert.deepEqual(await hiddenLabels(samples.EMAIL, broken), ["EMAIL"]);
  });

  test("a catastrophically slow pattern is stopped and the page stays responsive", async () => {
    // "(a+)+$" takes exponential time on a run of a's; the check must end at the
    // time limit while the page's own thread keeps running, and the next check work.
    const slow = changed({ apiProviders: { custom: [{ name: "Slow", pattern: "(a+)+$" }] } });
    let ticks = 0;
    const ticker = setInterval(() => ticks++, 50);
    const started = performance.now();
    await assert.rejects(detector.check(`${"a".repeat(40)}!`, slow), { reason: "timeout" });
    clearInterval(ticker);
    assert.ok(performance.now() - started < 3000, "stopped at the time limit");
    assert.ok(ticks >= 10, `the page's thread kept running (${ticks} ticks)`);
    assert.deepEqual(await hiddenLabels(samples.EMAIL, defaults), ["EMAIL"]);
  });

  test("a check started behind a slow one is not blamed for it", async () => {
    // The visitor removes a slow pattern while its check still runs: only the slow
    // check reports the time limit, the newer one gets its own answer.
    const slow = changed({ apiProviders: { custom: [{ name: "Slow", pattern: "(a+)+$" }] } });
    const slowCheck = detector.check(`${"a".repeat(40)}!`, slow);
    const newerCheck = detector.check(samples.EMAIL, defaults);
    await assert.rejects(slowCheck, { reason: "timeout" });
    assert.equal((await newerCheck).redacted, "write to [EMAIL]");
  });
});
