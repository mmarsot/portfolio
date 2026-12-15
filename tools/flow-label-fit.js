/*
 * A browser check for the workflow player: paste it into the console of the
 * player page (tools/serve.sh, then the page) to measure every box of every
 * path as drawn. It reports any word or name that leaves its box or touches
 * its icon, and a "not checked" line that leaves the company's border. Run
 * it on a desktop and a phone width, in light and dark; see
 * docs/workflow-player.md. The tests check label lengths without a browser.
 */
(async () => {
  const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
  const problems = [];
  const scenarios = document.querySelector("#flow-scenario");
  const paths = document.querySelector("#flow-run");
  for (const scenario of [...scenarios.options].map((option) => option.value)) {
    scenarios.value = scenario;
    scenarios.dispatchEvent(new Event("change"));
    for (const path of [...paths.options].map((option) => option.value)) {
      paths.value = path;
      paths.dispatchEvent(new Event("change"));
      await wait(100);
      const svg = document.querySelector(".flow-diagram-svg");
      const company = svg.querySelector(".flow-d-company").getBBox();
      for (const box of svg.querySelectorAll("[data-node]")) {
        const frame = box.querySelector("rect").getBBox();
        for (const text of box.querySelectorAll(".flow-d-kind, .flow-d-name")) {
          const at = text.getBBox();
          const inside =
            at.x >= frame.x + 8 &&
            at.x + at.width <= frame.x + frame.width - 4 &&
            at.y >= frame.y &&
            at.y + at.height <= frame.y + frame.height;
          if (!inside) problems.push(`${path} ${box.dataset.node}: "${text.textContent}" leaves its box`);
        }
        // The icon is 16 wide, 13 in from the box's left edge.
        if (box.querySelector(".flow-d-kind").getBBox().x < frame.x + 13 + 16 + 2)
          problems.push(`${path} ${box.dataset.node}: its word touches its icon`);
        const line = box.querySelector(".flow-d-unchecked")?.getBBox();
        if (line && (line.x < company.x || line.x + line.width > company.x + company.width))
          problems.push(`${path}: the "not checked" line leaves the company`);
      }
    }
  }
  return problems.length ? problems : "Every label fits.";
})();
