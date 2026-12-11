/**
 * Recordings kept on this device (IndexedDB «kunuz-hifz»): each session's recording and short clips
 * of the reader's mistakes, to listen to later. Nothing here leaves the device unless the reader
 * shares it. Old recordings are removed as new ones come (see prune).
 */
const DB = "kunuz-hifz";
const STORES = ["audio", "clips"] as const;
type Store = (typeof STORES)[number];

let opening: Promise<IDBDatabase | null> | null = null;
function open(): Promise<IDBDatabase | null> {
  opening ??= new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => {
        for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opening;
}

function run<T>(
  store: Store,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T | null> {
  return open().then(
    (db) =>
      new Promise<T | null>((resolve) => {
        if (!db) return resolve(null);
        try {
          const req = fn(db.transaction(store, mode).objectStore(store));
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      }),
  );
}

export const putBlob = (store: Store, key: string, blob: Blob) =>
  run(store, "readwrite", (s) => s.put(blob, key));
export const getBlob = (store: Store, key: string) => run<Blob>(store, "readonly", (s) => s.get(key));
export const deleteBlob = (store: Store, key: string) => run(store, "readwrite", (s) => s.delete(key));
export const allKeys = (store: Store) =>
  run<IDBValidKey[]>(store, "readonly", (s) => s.getAllKeys()).then((k) => (k ?? []).map(String));

/**
 * Keeps the recordings of the sessions still listed (newest first, at most `maxSessions`) and the
 * clips of the mistakes still listed (at most `maxClips`).
 */
export async function prune(sessionIds: string[], clipKeys: string[], maxSessions = 40, maxClips = 400) {
  const keepAudio = new Set(sessionIds.slice(0, maxSessions));
  const keepClips = new Set(clipKeys.slice(0, maxClips));
  for (const k of await allKeys("audio")) if (!keepAudio.has(k)) await deleteBlob("audio", k);
  for (const k of await allKeys("clips")) if (!keepClips.has(k)) await deleteBlob("clips", k);
}

/** Removes every recording kept on this device. */
export async function clearAll() {
  for (const store of STORES) for (const k of await allKeys(store)) await deleteBlob(store, k);
}

/** Plays a kept recording; resolves false when it is not there. */
export async function playKept(store: Store, key: string, audio: HTMLAudioElement): Promise<boolean> {
  const blob = await getBlob(store, key);
  if (!blob) return false;
  const url = URL.createObjectURL(blob);
  audio.src = url;
  audio.onended = () => URL.revokeObjectURL(url);
  try {
    await audio.play();
    return true;
  } catch {
    URL.revokeObjectURL(url);
    return false;
  }
}
