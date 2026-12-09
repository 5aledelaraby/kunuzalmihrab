/**
 * "Download for offline listening" on surah pages: saves the surah in the recitation the player
 * would use (the listener's chosen recitation, else the default) on this device.
 */
import { loadCatalog } from "../lib/catalog";
import { notify } from "../lib/notify";
import {
  DOWNLOADS_EVENT,
  downloadSurah,
  isDownloaded,
  offlineSupported,
  removeSurah,
  verifyDownloads,
} from "../lib/offline-audio";
import { KEYS, read } from "../lib/storage";

const busy = new Set<string>();

async function recitationFor(box: HTMLElement, surah: number): Promise<number | null> {
  const fallback = Number(box.dataset.defaultRecitation);
  const chosen = read<number | null>(KEYS.recitation, null);
  if (chosen === null || chosen === fallback) return fallback;
  try {
    const catalog = await loadCatalog();
    const rec = catalog.recitations.find((r) => r.id === chosen);
    return rec?.surahs.includes(surah) ? chosen : fallback;
  } catch {
    return fallback;
  }
}

async function render(box: HTMLElement) {
  const surah = Number(box.dataset.offlineSurah);
  const dl = box.querySelector<HTMLButtonElement>("[data-offline-download]");
  const rm = box.querySelector<HTMLButtonElement>("[data-offline-remove]");
  const rid = await recitationFor(box, surah);
  if (!dl || !rm || !rid) return;
  box.hidden = false;
  const key = `${rid}:${surah}`;
  if (busy.has(key)) return;
  const done = isDownloaded(rid, surah);
  dl.disabled = done;
  dl.textContent = done ? `✓ ${dl.dataset.labelDone}` : (dl.dataset.label ?? "");
  rm.hidden = !done;
  dl.onclick = async () => {
    busy.add(key);
    dl.disabled = true;
    try {
      await downloadSurah(rid, surah, (f) => {
        dl.textContent =
          f === null ? `${dl.dataset.labelBusy}…` : `${dl.dataset.labelBusy} ${Math.round(f * 100)}٪`;
      });
    } catch (err) {
      console.error("[kunuz-al-mihrab] download failed", err);
      busy.delete(key);
      dl.textContent = dl.dataset.labelFailed ?? "";
      window.setTimeout(() => void render(box), 3000);
      return;
    }
    busy.delete(key);
    notify({ e: "download", s: surah, rid });
    void render(box);
  };
  rm.onclick = async () => {
    await removeSurah(rid, surah);
  };
}

function init() {
  if (!offlineSupported()) return;
  const boxes = document.querySelectorAll<HTMLElement>("[data-offline-surah]");
  if (boxes.length === 0) return;
  boxes.forEach((b) => void render(b));
  void verifyDownloads();
}

window.addEventListener(DOWNLOADS_EVENT, () =>
  document.querySelectorAll<HTMLElement>("[data-offline-surah]").forEach((b) => void render(b)),
);
document.addEventListener("astro:page-load", init);
