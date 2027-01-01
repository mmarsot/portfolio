// The script of the post "Fool the scorer": starts the judge in its worker, then opens the bench.
// Until then, and if the worker cannot start, the text around the bench stands on its own.
import { createDetector as createJudge } from "../../detector-client.js";
import { startBench } from "./bench-view.js";

const bench = document.querySelector("[data-bench]");
document.querySelector("[data-no-script]").hidden = true;
const judge = createJudge({
  startWorker: () => new Worker(new URL("../worker.js", import.meta.url), { type: "module" }),
});

try {
  const { values } = await judge.load();
  await startBench(bench, { check: judge.check, values }).ready;
  bench.hidden = false;
} catch {
  document.querySelector("[data-load-error]").hidden = false;
}
