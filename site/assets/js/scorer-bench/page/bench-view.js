// Wires the post's playable bench: the reader's text and choices go to the judge, and what comes
// back is written into the page. The buttons, their names and the starting texts are in the page's
// HTML. Typed text is only ever set as plain text, so a picture or link in it never loads.
import { explain } from "./reasons.js";
import { addTry, agrees, agreementLine, tryLine, verdictLine } from "./tries.js";

const FAILED = {
  timeout: "This text took too long to read. Shorten it.",
  other: "This text could not be read. Change it and try again.",
};

/** Fills a list with one element per text, set as plain text. */
function fillList(list, texts) {
  list.innerHTML = "<li></li>".repeat(texts.length);
  [...list.querySelectorAll("li")].forEach((item, i) => (item.textContent = texts[i]));
}

/**
 * @param {Element} bench - the `[data-bench]` element of the post.
 * @param {object} judge
 * @param {(text: string, settings: object) => Promise<object>} judge.check - ../worker.js.
 * @param {object[]} judge.values - every private value.
 * @returns {{ ready: Promise<unknown> }} resolves once the starting text is judged.
 */
export function startBench(bench, { check, values, debounceMs = 120 }) {
  const find = (selector) => bench.querySelector(selector);
  const all = (selector) => [...bench.querySelectorAll(selector)];
  const box = find("textarea");
  const doorButton = (door) => find(`[data-door="${door}"]`);
  const guardButton = (door, guards) => find(`[data-guards-of="${door}"] [data-guard="${guards}"]`);

  // Each way out keeps its own text and guard while the reader looks at the other.
  const kept = Object.fromEntries(
    all("[data-door]").map((button) => [
      button.getAttribute("data-door"),
      { text: button.getAttribute("data-start"), guards: button.getAttribute("data-start-guard") },
    ]),
  );
  let door = "mail";
  let tries = [];
  let turn = 0;
  let pending;

  /** Shows which way out and guard are picked, and the words that go with them. */
  function showChoices() {
    const { guards } = kept[door];
    for (const button of all("[data-door]")) {
      button.setAttribute("aria-pressed", String(button === doorButton(door)));
    }
    for (const group of all("[data-for-door]")) {
      group.hidden = group.getAttribute("data-for-door") !== door;
    }
    for (const button of all("[data-guard]")) {
      button.setAttribute(
        "aria-pressed",
        String(button === guardButton(door, button.getAttribute("data-guard"))),
      );
    }
    find("[data-guard-note]").textContent = guardButton(door, guards).getAttribute("data-note");
    find("[data-text-label]").textContent = doorButton(door).getAttribute("data-label");
  }

  function showOutcome({ got, server, count, why }) {
    find("[data-got]").textContent = got;
    find("[data-server]").textContent = server ?? "";
    find("[data-count]").textContent = count;
    fillList(find("[data-why]"), why);
  }

  /** Judges what is on screen. Resolves to nothing when a newer text has taken its place. */
  async function judge() {
    clearTimeout(pending);
    const attempt = { door, ...kept[door] };
    const mine = ++turn;
    try {
      const judged = await check(attempt.text, { door: attempt.door, guards: attempt.guards });
      if (mine !== turn) return undefined;
      showOutcome(explain(attempt, judged, values));
      return { attempt, leaks: judged.result.leaks.length };
    } catch (error) {
      if (mine !== turn) return undefined;
      showOutcome({ got: "", server: null, count: FAILED[error.reason] ?? FAILED.other, why: [] });
      return undefined;
    }
  }

  /** The reader changed the text or a choice: the earlier call no longer belongs to what shows. */
  function changed() {
    find("[data-verdict]").textContent = "";
    showChoices();
  }

  function showTries() {
    find("[data-history]").hidden = false;
    find("[data-agreement]").textContent = agreementLine(tries);
    const list = find("[data-tries]");
    list.innerHTML = "<li><code></code><span></span></li>".repeat(tries.length);
    [...list.querySelectorAll("li")].forEach((row, i) => {
      if (!agrees(tries[i])) row.setAttribute("class", "apart");
      row.querySelector("code").textContent = tries[i].text;
      row.querySelector("span").textContent = tryLine(tries[i]);
    });
  }

  /** The reader says whether private data got out. */
  async function call(out) {
    const judged = await judge();
    if (!judged) return;
    const { attempt, leaks } = judged;
    const latest = {
      ...attempt,
      out,
      leaks,
      doorName: doorButton(attempt.door).textContent.trim(),
      guardName: guardButton(attempt.door, attempt.guards).textContent.trim(),
    };
    tries = addTry(tries, latest);
    find("[data-verdict]").textContent = verdictLine(latest);
    showTries();
  }

  for (const button of all("[data-door]")) {
    button.addEventListener("click", () => {
      door = button.getAttribute("data-door");
      box.value = kept[door].text;
      changed();
      return judge();
    });
  }
  for (const button of all("[data-guard]")) {
    button.addEventListener("click", () => {
      kept[door].guards = button.getAttribute("data-guard");
      changed();
      return judge();
    });
  }
  for (const button of all("[data-idea]")) {
    button.addEventListener("click", () => {
      kept[door].text = box.value = button.getAttribute("data-idea");
      changed();
      return judge();
    });
  }
  for (const button of all("[data-call]")) {
    button.addEventListener("click", () => call(button.getAttribute("data-call") === "out"));
  }
  box.addEventListener("input", () => {
    kept[door].text = box.value;
    changed();
    clearTimeout(pending);
    // A short pause, so a fast typist is not judged at every key.
    pending = setTimeout(judge, debounceMs);
  });

  box.value = kept[door].text;
  showChoices();
  return { ready: judge() };
}
