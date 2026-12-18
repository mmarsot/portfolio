/**
 * The Threat Lab's history: the replays a visitor watched to the end, kept
 * only in their own browser's IndexedDB under a database of the lab's own,
 * so it never mixes with other pages' data. Nothing here is sent anywhere,
 * and Clear deletes every entry.
 */

/** The database's name, the lab's own, and its one store. */
export const historyDatabase = "threat-lab-history";
const store = "replays";

/** Turns an IndexedDB request into a promise of its result. */
const done = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/**
 * Opens the history.
 * @param {IDBFactory} indexedDB - the browser's IndexedDB (a fake one in the tests).
 * @returns {Promise<{ add: (entry: object) => Promise<void>, list: () => Promise<object[]>,
 *   clear: () => Promise<void> }>} the history; list gives the newest entry first.
 */
export async function openHistory(indexedDB) {
  const opening = indexedDB.open(historyDatabase, 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore(store, { autoIncrement: true });
  const database = await done(opening);
  const transact = (mode) => database.transaction(store, mode).objectStore(store);
  return {
    add: async (entry) => {
      await done(transact("readwrite").add(entry));
    },
    list: async () => (await done(transact("readonly").getAll())).reverse(),
    clear: async () => {
      await done(transact("readwrite").clear());
    },
  };
}
