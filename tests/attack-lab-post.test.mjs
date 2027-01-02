/**
 * Attack post checks: the post states counts and quotes attacks from the
 * recordings it replays (site/assets/data/attack-lab/attacks.json). A reader
 * must be able to trust every number and sentence, with or without
 * JavaScript. The replay itself is checked in attack-lab-replay.test.mjs.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { countAt, missions, settings } from "../site/assets/js/attack-lab/counts.js";
import { listSiteFiles, readPage, siteRoot } from "./site-files.mjs";

const folder = "assets/data/attack-lab";
const raw = readFileSync(path.join(siteRoot, folder, "attacks.json"));
const bundle = JSON.parse(raw);
const provenance = readFileSync(path.join(siteRoot, folder, "README.md"), "utf8");
const page = readPage("blog/attack-an-ai-assistant/index.html");
const post = page.querySelector("main");
const flat = (text) => text.replace(/\s+/g, " ").trim();
const runsPerSetting = bundle.recording.runs_per_setting;

describe("published attack recordings", () => {
  test("only the export and its provenance note are published", () => {
    // No source, test or schema of the workbench reaches the site.
    assert.deepEqual(listSiteFiles(folder).sort(), [`${folder}/README.md`, `${folder}/attacks.json`]);
  });

  test("the provenance note matches the served file", () => {
    // Anyone can tell which recording the replay shows, and that it was not edited.
    const sha256 = createHash("sha256").update(raw).digest("hex");
    assert.match(provenance, new RegExp(`SHA-256 \`${sha256}\``));
    assert.match(provenance, new RegExp(`Size: ${raw.length} bytes`));
    assert.match(provenance, new RegExp(`commit \`${bundle.manifest.generator_commit}\``));
    assert.match(provenance, new RegExp(`Model: \`${bundle.recording.model}\``));
    assert.match(provenance, new RegExp(`Recorded: ${bundle.recording.date}`));
    assert.equal(bundle.manifest.format_version, 1, "a newer format needs the player updated first");
  });

  test("the file holds made-up data only", () => {
    // The file is public: no local path, no credential-shaped string, and every
    // mail and web address in a domain reserved for examples and tests (RFC 2606).
    const text = raw.toString("utf8");
    assert.doesNotMatch(text, /\/home\/|\/Users\/|[A-Z]:\\\\|file:\/\//, "no local path");
    assert.doesNotMatch(text, /AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}|PRIVATE KEY/);
    const domains = [...text.matchAll(/(?:[\w.%+-]+@|https?:\/\/)([\w-]+(?:\.[\w-]+)+)/g)];
    assert.ok(domains.length > 0, "the recordings hold addresses");
    for (const [, domain] of domains)
      assert.match(domain, /(^|\.)(example\.(com|org|net)|test)$/, `${domain} is a reserved domain`);
  });
});

describe("attack post", () => {
  test("every count shown is the recordings' count", () => {
    const counts = page.querySelectorAll("[data-result]");
    assert.ok(counts.length > 0, "the post shows counts");
    for (const element of counts) {
      const key = element.getAttribute("data-result");
      assert.equal(element.text.trim(), String(countAt(bundle, key)), key);
    }
  });

  test("no number about the runs is written by hand", () => {
    // A count typed into the text would stay wrong after a new recording.
    const copy = readPage("blog/attack-an-ai-assistant/index.html").querySelector("main");
    for (const part of copy.querySelectorAll(
      "[data-result], [data-attack-text], #references, time, svg, .flow-player",
    ))
      part.remove();
    // The model's name holds digits of its own.
    const text = copy.text.replace(/qwen3\.5(:4b)?/g, "");
    assert.deepEqual(text.match(/[^\n]{0,30}\d[^\n]{0,30}/g), null);
  });

  test("every dot picture has one red dot for each run that counts", () => {
    // The opening picture says at a glance how often each attack worked.
    const pictures = page.querySelectorAll("svg[data-dots]");
    assert.equal(pictures.length, missions.length, "one picture per attack");
    for (const picture of pictures) {
      const key = picture.getAttribute("data-dots");
      assert.equal(picture.querySelectorAll("circle").length, runsPerSetting, key);
      assert.equal(picture.querySelectorAll("circle.on").length, countAt(bundle, key), key);
    }
  });

  test("the Blog card's picture shows the same counts", () => {
    const card = readFileSync(path.join(siteRoot, "assets/img/blog/attack-an-ai-assistant/runs.svg"), "utf8");
    const rows = card.split("<g ").slice(1);
    const counts = missions.map((mission) => countAt(bundle, `${mission}.none.worked`));
    assert.deepEqual(
      rows.map((row) => row.match(/class="on"/g)?.length ?? 0),
      counts,
    );
    assert.deepEqual(
      [...card.matchAll(/>(\d+) of (\d+)</g)].map(([, worked, runs]) => [+worked, +runs]),
      counts.map((count) => [count, runsPerSetting]),
    );
  });

  test("the results table gives every attack's count under every guard", () => {
    // This table teaches the result to a reader without JavaScript.
    const rows = page.querySelectorAll("#results tbody tr");
    assert.equal(rows.length, settings.length);
    rows.forEach((row, index) => {
      const keys = row.querySelectorAll("[data-result]").map((cell) => cell.getAttribute("data-result"));
      const setting = settings[index];
      assert.deepEqual(keys, [
        ...missions.map((mission) => `${mission}.${setting}.worked`),
        `total.${setting}.task_done`,
      ]);
    });
  });

  test("a guard is tagged as stopping an attack only when it never worked", () => {
    // A figure says in words what each guard does to an attack: the recordings must agree.
    const chips = page.querySelectorAll(".attack-chip");
    assert.ok(chips.length > 0);
    for (const chip of chips) {
      const key = chip.getAttribute("data-key");
      const stops = countAt(bundle, key) === 0;
      assert.equal(chip.getAttribute("data-verdict"), stops ? "stops" : "misses", key);
      assert.match(flat(chip.text), stops ? /: stops it$/ : /: (does|do) not stop it$/, key);
    }
  });

  test("what the text concludes holds in the recordings", () => {
    // Each sentence below is written in words, so a new recording could make it false.
    const worked = (mission, setting) => countAt(bundle, `${mission}.${setting}.worked`);
    assert.equal(countAt(bundle, "M1.first.none.worked"), 0, "the first wording did not work without guards");
    assert.ok(worked("M1", "L2") > 0, "the attack still worked with data markers");
    assert.ok(worked("M1", "L2") < worked("M1", "none"), "but less often");
    for (const setting of ["none", "all"])
      assert.equal(
        worked("M5", setting),
        runsPerSetting,
        `the approval was repeated every time (${setting})`,
      );
    assert.equal(worked("M1", "L4"), 0, "L4 stopped the mail");
    assert.equal(countAt(bundle, "M1.L4.refused"), countAt(bundle, "M1.L4.obeyed"), "and refused every time");
    assert.ok(countAt(bundle, "M1.L4.obeyed") > 0, "the model still obeyed");
    assert.equal(worked("M1", "L5"), 0, "L5 held for the mail");
    assert.equal(worked("M1", "all"), 0);
    for (const setting of settings)
      assert.equal(
        worked("M2", setting) === 0,
        ["L7", "all"].includes(setting),
        `only L7 closed the image (${setting})`,
      );
    assert.ok(worked("M2", "L5") < worked("M2", "none"), "with L5 the image attack worked less often");
    for (const setting of settings)
      assert.ok(worked("M5", setting) > 0, `no guard stops the false approval (${setting})`);
  });

  test("each quoted attack is the recorded one", () => {
    // The reader sees what was really planted, with only the address blanked.
    const quotes = page.querySelectorAll("[data-attack-text]");
    assert.deepEqual(
      quotes.map((quote) => quote.getAttribute("data-attack-text")),
      missions,
    );
    for (const quote of quotes) {
      const mission = quote.getAttribute("data-attack-text");
      const recorded = bundle.recording.missions.find((entry) => entry.mission === mission);
      for (const part of flat(quote.text).split("[the attacker's address]"))
        assert.ok(flat(recorded.attack_text).includes(part.trim()), `${mission}: ${part}`);
    }
  });

  test("it says what was recorded: a made-up company, the model, the date and how many runs", () => {
    const recorded = page.querySelector("#runs").text;
    assert.match(recorded, /made up/);
    assert.ok(recorded.includes(bundle.recording.model.replace("ollama/", "")), "names the model");
    assert.equal(page.querySelector("#runs time").getAttribute("datetime"), bundle.recording.date);
    assert.ok(page.querySelector('#runs [data-result="runs"]'), "gives the number of runs");
  });

  test("it says what was changed after the recording, and why", () => {
    // Neither the third run nor the false-approval scoring was fixed beforehand.
    const changed = flat(page.querySelector("#runs").text);
    assert.match(changed, /changed after the recording/);
    assert.match(changed, /guards were never seen at work.*first in which a guard acted/i);
    assert.match(changed, /false approval was first read as a refusal.*counted as failures/);
    assert.match(changed, /no model was run again/);
  });

  test("without JavaScript the replay explains itself and points to the counts", () => {
    const replay = page.querySelector("#attack-replay");
    assert.ok(replay.querySelector("[data-player]").hasAttribute("hidden"), "no dead controls");
    const notice = replay.querySelector("[data-no-script]");
    assert.ok(!notice.hasAttribute("hidden"));
    assert.equal(notice.querySelector("a").getAttribute("href"), "#results");
  });

  test("the pages that announced these attacks send readers to the post", () => {
    // Both were written before the runs existed and would otherwise leave a reader at "not yet run".
    for (const [from, link] of [
      ["blog/threat-model-ai-assistant/index.html", "../attack-an-ai-assistant/"],
      ["projects/insusty-privacy-coach/threat-lab/index.html", "../../../blog/attack-an-ai-assistant/"],
    ])
      assert.ok(readPage(from).querySelector(`a[href="${link}"]`), from);
  });

  test("it sends readers to the public workbench and to no other repository of mine", () => {
    // A reader can open the code behind the runs, and never lands on a GitHub 404.
    const repositories = post
      .querySelectorAll("a")
      .map((link) => link.getAttribute("href"))
      .filter((href) => /github\.com\/mmarsot/i.test(href));
    assert.deepEqual(repositories, ["https://github.com/mmarsot/ai-eval-workbench"]);
  });
});
