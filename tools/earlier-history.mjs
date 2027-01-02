/**
 * The workbench became public as a fresh history, so the commit ids of exports made before that
 * exist nowhere a visitor can look. The import tools keep them as a record and say so.
 */
const EARLIER_COMMITS = [
  "c7d455de6cf0d316850dc698388d17b6045d1452", // attack recordings
  "319892670d4e6569b608a5840bbcce12afcc1ff6", // the commit that exported them
  "bdfe9fb046be367b6ed4b592ed670bf5105a8e41", // company runs
  "4df3f7393133d6f5095311abce8c36953dfb7b64", // scorer bench
];

/**
 * The paragraph a provenance note adds for an export from the earlier history.
 * @param {...string} commits - the commit ids the note names.
 * @returns {string} the paragraph, or nothing when every id is in the public repository.
 */
export function earlierHistoryNote(...commits) {
  // A tool may be given a short id, so a prefix of an old id counts.
  const isEarlier = (commit) => EARLIER_COMMITS.some((earlier) => earlier.startsWith(commit));
  if (!commits.some(isEarlier)) return "";
  return `
Commit ids here are from the workbench's earlier private history, kept as a
record: they are not in the public repository.
`;
}
