// Moves large results out of memory into IndexedDB, on the person's own device. They are
// deleted when the tab closes. If the browser is stopped before that, the next visit to a
// tool deletes them.

const largeFile = 20 * 1024 * 1024;
const databaseName = 'large-files';
const storeName = 'files';
const lockPrefix = 'large-files:';

interface Disk {
  database: IDBDatabase;
  /** Every key starts with this, so a tab deletes only its own files. */
  tab: string;
}

let disk: Promise<Disk | undefined> | undefined;
const keys = new WeakMap<File, string>();

/** Opens the store, once. Undefined when the browser doesn't allow it. */
export function openDisk(): Promise<Disk | undefined> {
  disk ??= prepareDisk().catch(() => undefined);
  return disk;
}

/**
 * Returns the same file, kept on disk when it's large. Returns the file it was given when
 * it's small, or when the disk is full or not available.
 */
export async function moveToDisk(file: File): Promise<File> {
  if (file.size < largeFile) return file;
  const opened = await openDisk();
  if (!opened) return file;
  const key = `${opened.tab}/${crypto.randomUUID()}`;
  try {
    await inStore(opened.database, 'readwrite', (store) => store.put(file, key));
    const stored: unknown = await inStore(opened.database, 'readonly', (store) => store.get(key));
    if (!(stored instanceof File) || stored.size !== file.size) return file;
    keys.set(stored, key);
    return stored;
  } catch {
    return file;
  }
}

/** Deletes a file that `moveToDisk` returned. Does nothing for other files. */
export async function deleteFromDisk(file: File) {
  const key = keys.get(file);
  const opened = await openDisk();
  if (key === undefined || !opened) return;
  await inStore(opened.database, 'readwrite', (store) => store.delete(key)).catch(() => {});
}

async function prepareDisk(): Promise<Disk> {
  // A tab holds its lock until it closes, however it closes. So files whose lock is free
  // were left behind, and another open tab's files are never touched.
  const tab = crypto.randomUUID();
  await new Promise<void>((resolve, reject) => {
    navigator.locks
      .request(lockPrefix + tab, () => {
        resolve();
        return new Promise(() => {});
      })
      .catch(reject);
  });

  const database = await openDatabase();
  const { held = [] } = await navigator.locks.query();
  const openTabs = held.map((lock) => lock.name?.replace(lockPrefix, ''));
  const saved = await inStore(database, 'readonly', (store) => store.getAllKeys());
  const leftovers = saved.filter((key) => !openTabs.includes(String(key).split('/')[0]));
  await Promise.all(
    leftovers.map((key) => inStore(database, 'readwrite', (store) => store.delete(key))),
  );

  window.addEventListener('pagehide', (event) => {
    // The browser may keep the page, to show it again with the Back button.
    if (event.persisted) return;
    const change = database.transaction(storeName, 'readwrite');
    change.objectStore(storeName).delete(IDBKeyRange.bound(`${tab}/`, `${tab}/\uffff`));
    change.commit();
  });
  return { database, tab };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Runs one request, and waits until its change is saved. */
function inStore<Result>(
  database: IDBDatabase,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<Result>,
): Promise<Result> {
  return new Promise((resolve, reject) => {
    const change = database.transaction(storeName, mode);
    const request = run(change.objectStore(storeName));
    change.oncomplete = () => resolve(request.result);
    change.onabort = () => reject(change.error);
  });
}
