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
import { uiNumber } from "../lib/ui-text";

/** Surahs being saved now, and the part that is done (null: not known). They go on on other pages too. */
const busy = new Map<string, number | null>();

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

/** The button of a surah being saved: what part is done, on any page that shows this surah. */
function paintBusy(key: string) {
  const f = busy.get(key) ?? null;
  document.querySelectorAll<HTMLButtonElement>(`[data-offline-download][data-key="${key}"]`).forEach((dl) => {
    const part = f === null ? "…" : ` ${uiNumber(f, { style: "percent", maximumFractionDigits: 0 })}`;
    dl.disabled = true;
    dl.textContent = `${dl.dataset.labelBusy}${part}`;
  });
}

async function render(box: HTMLElement) {
  void renderAll(box);
  const surah = Number(box.dataset.offlineSurah);
  const dl = box.querySelector<HTMLButtonElement>("[data-offline-download]");
  const rm = box.querySelector<HTMLButtonElement>("[data-offline-remove]");
  const rid = await recitationFor(box, surah);
  if (!dl || !rm || !rid) return;
  box.hidden = false;
  const key = `${rid}:${surah}`;
  dl.dataset.key = key;
  const done = isDownloaded(rid, surah);
  rm.hidden = !done;
  rm.onclick = () => void removeSurah(rid, surah);
  if (busy.has(key)) return paintBusy(key);
  dl.disabled = done;
  dl.textContent = done ? `✓ ${dl.dataset.labelDone}` : (dl.dataset.label ?? "");
  dl.onclick = async () => {
    if (busy.has(key)) return;
    busy.set(key, null);
    paintBusy(key);
    try {
      await downloadSurah(rid, surah, (f) => {
        busy.set(key, f);
        paintBusy(key);
      });
    } catch (err) {
      console.error("[kunuz-al-mihrab] download failed", err);
      busy.delete(key);
      dl.textContent = dl.dataset.labelFailed ?? "";
      window.setTimeout(rerender, 3000);
      return;
    }
    busy.delete(key);
    notify({ e: "download", s: surah, rid });
    rerender();
  };
}

function init() {
  if (!offlineSupported()) return;
  const boxes = document.querySelectorAll<HTMLElement>("[data-offline-surah]");
  if (boxes.length === 0) return;
  boxes.forEach((b) => void render(b));
  void verifyDownloads();
}

const rerender = () =>
  document.querySelectorAll<HTMLElement>("[data-offline-surah]").forEach((b) => void render(b));
window.addEventListener(DOWNLOADS_EVENT, rerender);
window.addEventListener("kunuz:recitation", rerender);

/** Whole-Quran download for the chosen recitation: one surah after another, can be stopped. */
let allRun: { rid: number; stop: boolean; done: number; total: number } | null = null;

/** While it runs, the button shows how far it is and stops it, on any page. */
function paintAll(btn: HTMLButtonElement, run: NonNullable<typeof allRun>) {
  btn.disabled = run.stop; // stopping: the surah being saved is finished first
  btn.textContent = `${btn.dataset.labelBusy} ${uiNumber(run.done)}/${uiNumber(run.total)} · ${btn.dataset.labelStop}`;
  btn.onclick = () => {
    run.stop = true;
    btn.disabled = true;
  };
}

async function renderAll(box: HTMLElement) {
  const btn = box.querySelector<HTMLButtonElement>("[data-offline-all]");
  const rid = await recitationFor(box, Number(box.dataset.offlineSurah));
  if (!btn || !rid) return;
  if (allRun) return paintAll(btn, allRun);
  let surahs: number[] = [];
  try {
    surahs = (await loadCatalog()).recitations.find((r) => r.id === rid)?.surahs ?? [];
  } catch {
    return;
  }
  const missing = surahs.filter((s) => !isDownloaded(rid, s));
  btn.textContent = missing.length === 0 ? `✓ ${btn.dataset.labelDone}` : (btn.dataset.label ?? "");
  btn.disabled = missing.length === 0;
  btn.onclick = async () => {
    if (allRun || !window.confirm(`${btn.dataset.label}\n${btn.dataset.note}`)) return;
    const run = { rid, stop: false, done: surahs.length - missing.length, total: surahs.length };
    allRun = run;
    rerender();
    try {
      for (const s of missing) {
        if (run.stop) break;
        // One saved meanwhile from its own page is not fetched again.
        if (!isDownloaded(rid, s)) await downloadSurah(rid, s, () => undefined);
        run.done += 1;
        rerender();
      }
    } catch (err) {
      console.error("[kunuz-al-mihrab] whole-Quran download stopped", err);
    } finally {
      allRun = null;
      rerender();
    }
  };
}

document.addEventListener("astro:page-load", init);
