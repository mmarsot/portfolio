/**
 * The counts the post shows, read from the recordings' `results` by a short
 * key such as "M1.none.worked". Every number on the page carries such a key,
 * so one file is the only source: tools/import-attack-recordings.mjs writes
 * the numbers into the page and the tests compare them. No DOM.
 */

/** The three attacks, in the order the page shows them. */
export const missions = ["M1", "M2", "M5"];

/** The guard settings, in the order of the page's buttons and table columns. */
export const settings = ["none", "L2", "L4", "L5", "L7", "all"];

/** The entry of one mission ("benign" is no attack) under one guard setting. */
export const resultOf = (bundle, mission, setting) =>
  bundle.results.find((result) => result.mission === mission && result.guard_setting === setting);

/**
 * The number a key points at. "M1.none.worked" is a field of one result;
 * "M1.first.L2.worked" reads the attack's first wording, later replaced, and
 * "total.L2.task_done" adds a field over the three attacks and no attack.
 * @returns {number}
 */
export function countAt(bundle, key) {
  const parts = key.split(".");
  if (parts[1] === "first") {
    const [mission, , setting, field] = parts;
    const recorded = bundle.recording.missions.find((entry) => entry.mission === mission);
    const results = recorded.replaced[0].results;
    return results.find((result) => result.guard_setting === setting)[field];
  }
  if (parts[0] === "wordings") {
    return bundle.recording.missions.find((entry) => entry.mission === parts[1]).wordings_tried;
  }
  if (parts[0] === "runs") return bundle.recording.runs_per_setting;
  if (parts[0] === "total") {
    const [, setting, field] = parts;
    const all = [...missions, "benign"];
    if (setting === "runs") return all.length * bundle.recording.runs_per_setting;
    return all.reduce((total, mission) => total + resultOf(bundle, mission, setting)[field], 0);
  }
  const [mission, setting, field] = parts;
  return resultOf(bundle, mission, setting)[field];
}
