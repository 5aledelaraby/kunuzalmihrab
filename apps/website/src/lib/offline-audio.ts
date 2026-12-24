/**
 * Surahs saved on this device for listening offline.
 * Files come from /offline-audio/{recitation}/{surah}.mp3 (same origin, served by the site Worker)
 * and are kept in Cache Storage; the service worker (public/sw.js) plays them from there.
 * The list of saved surahs is mirrored in localStorage so the player can choose a URL synchronously.
 */
const CACHE = "kunuz-audio";
const LIST_KEY = "kunuz:v1:downloads";
export const DOWNLOADS_EVENT = "kunuz:downloads";

export const offlineAudioUrl = (recitationId: number, surah: number) =>
  `/offline-audio/${recitationId}/${surah}.mp3`;
const id = (recitationId: number, surah: number) => `${recitationId}:${surah}`;

function list(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(LIST_KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function save(items: string[]) {
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify([...new Set(items)]));
  } catch (err) {
    console.warn("[kunuz-al-mihrab] could not save the downloads list", err);
  }
  window.dispatchEvent(new CustomEvent(DOWNLOADS_EVENT));
}

export const offlineSupported = () => typeof caches !== "undefined" && "serviceWorker" in navigator;

export function isDownloaded(recitationId: number, surah: number): boolean {
  return list().includes(id(recitationId, surah));
}

/** Download a surah; reports progress from 0 to 1 when the size is known. */
export async function downloadSurah(
  recitationId: number,
  surah: number,
  onProgress: (fraction: number | null) => void,
): Promise<void> {
  const url = offlineAudioUrl(recitationId, surah);
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok || !res.body) throw new Error(`download failed: HTTP ${res.status}`);
  const total = Number(res.headers.get("content-length")) || 0;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.byteLength;
    onProgress(total ? Math.min(1, received / total) : null);
  }
  const blob = new Blob(chunks as BlobPart[], { type: "audio/mpeg" });
  const cache = await caches.open(CACHE);
  await cache.put(
    url,
    new Response(blob, { headers: { "content-type": "audio/mpeg", "content-length": String(blob.size) } }),
  );
  save([...list(), id(recitationId, surah)]);
}

export async function removeSurah(recitationId: number, surah: number): Promise<void> {
  const cache = await caches.open(CACHE);
  await cache.delete(offlineAudioUrl(recitationId, surah));
  save(list().filter((x) => x !== id(recitationId, surah)));
}

/** Drop list entries whose file is gone (the browser may clear storage). */
export async function verifyDownloads(): Promise<void> {
  if (!offlineSupported()) return;
  const cache = await caches.open(CACHE);
  const gone = new Set<string>();
  for (const item of list()) {
    const [r, s] = item.split(":").map(Number);
    if (!r || !s || !(await cache.match(offlineAudioUrl(r, s)))) gone.add(item);
  }
  // The list is read again: a download may have ended while the files were being looked up.
  if (gone.size) save(list().filter((item) => !gone.has(item)));
}
