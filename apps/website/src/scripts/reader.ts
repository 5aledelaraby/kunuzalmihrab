/**
 * Reading-page behaviour (progressive enhancement; the text is fully readable without it):
 * font size, reading mode, script, bookmarks, copy, reading history and last position.
 */
import { KEYS, pushCapped, read, write, type Bookmark, type HistoryEntry } from "../lib/storage";

interface ReaderPrefs {
  scale?: number;
  mode?: "translation" | "arabic";
  script?: "uthmani" | "simple";
}

const MIN = 0.8;
const MAX = 1.8;

function applyPrefs(p: ReaderPrefs) {
  const d = document.documentElement;
  if (p.scale) d.style.setProperty("--quran-scale", String(p.scale));
  if (p.mode) d.dataset.readerMode = p.mode;
  if (p.script) d.dataset.script = p.script;
  document
    .querySelectorAll<HTMLButtonElement>("[data-reader-mode]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String((p.mode ?? "translation") === b.dataset.readerMode)),
    );
  document
    .querySelectorAll<HTMLButtonElement>("[data-reader-script]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String((p.script ?? "uthmani") === b.dataset.readerScript)),
    );
}

function updatePrefs(patch: ReaderPrefs) {
  const next = { ...read<ReaderPrefs>(KEYS.reader, {}), ...patch };
  write(KEYS.reader, next);
  applyPrefs(next);
}

function syncBookmarks() {
  const keys = new Set(read<Bookmark[]>(KEYS.bookmarks, []).map((b) => b.key));
  document.querySelectorAll<HTMLButtonElement>("[data-bookmark]").forEach((b) => {
    const on = keys.has(b.dataset.bookmark ?? "");
    b.setAttribute("aria-pressed", String(on));
    const label = on ? b.dataset.labelOn : b.dataset.labelOff;
    const text = b.querySelector(".label");
    if (text && label) text.textContent = label;
  });
}

function toggleBookmark(key: string) {
  const list = read<Bookmark[]>(KEYS.bookmarks, []);
  const exists = list.some((b) => b.key === key);
  write(
    KEYS.bookmarks,
    exists ? list.filter((b) => b.key !== key) : [{ key, at: Date.now() }, ...list].slice(0, 500),
  );
  syncBookmarks();
}

async function copyVerse(btn: HTMLButtonElement) {
  const article = btn.closest<HTMLElement>("[data-verse]");
  const text =
    article?.querySelector<HTMLElement>('.ayah-text[data-script="uthmani"] .t')?.textContent?.trim() ?? "";
  const ref = btn.dataset.copyRef ?? "";
  try {
    await navigator.clipboard.writeText(`${text}\n${ref}`);
    const label = btn.querySelector(".label");
    if (label) {
      const before = label.textContent;
      label.textContent = btn.dataset.done ?? "✓";
      window.setTimeout(() => (label.textContent = before), 1800);
    }
  } catch (err) {
    console.warn("[kunuz-al-mihrab] clipboard unavailable", err);
  }
}

let observer: IntersectionObserver | null = null;

function trackReading() {
  observer?.disconnect();
  const verses = [...document.querySelectorAll<HTMLElement>("[data-verse]")];
  if (verses.length === 0) return;
  let lastSaved = "";
  observer = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((e) => e.isIntersecting).map((e) => e.target as HTMLElement);
      const top = visible.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0];
      const key = top?.dataset.verse;
      if (!top || !key || key === lastSaved) return;
      lastSaved = key;
      const surah = Number(key.split(":")[0]);
      const url = `${location.pathname}#${top.id}`;
      write(KEYS.lastRead, { key, url, at: Date.now() });
      pushCapped<HistoryEntry>(
        KEYS.history,
        { surah, key, url, at: Date.now() },
        (a, b) => a.surah === b.surah,
        50,
      );
    },
    { rootMargin: "-20% 0px -60% 0px" },
  );
  verses.forEach((v) => observer?.observe(v));
}

function init() {
  const prefs = read<ReaderPrefs>(KEYS.reader, {});
  applyPrefs(prefs);
  syncBookmarks();
  trackReading();
  document.querySelectorAll<HTMLButtonElement>("[data-font]").forEach((b) => {
    b.onclick = () => {
      const cur = read<ReaderPrefs>(KEYS.reader, {}).scale ?? 1;
      const next = Math.round(Math.min(MAX, Math.max(MIN, cur + Number(b.dataset.font))) * 10) / 10;
      updatePrefs({ scale: next });
    };
  });
  document.querySelectorAll<HTMLButtonElement>("[data-reader-mode]").forEach((b) => {
    b.onclick = () => updatePrefs({ mode: b.dataset.readerMode as ReaderPrefs["mode"] });
  });
  document.querySelectorAll<HTMLButtonElement>("[data-reader-script]").forEach((b) => {
    b.onclick = () => updatePrefs({ script: b.dataset.readerScript as ReaderPrefs["script"] });
  });
  const list = document.querySelector<HTMLElement>("[data-verses]");
  if (list) {
    list.onclick = (e) => {
      const target = e.target as Element;
      const bm = target.closest<HTMLButtonElement>("[data-bookmark]");
      if (bm?.dataset.bookmark) return toggleBookmark(bm.dataset.bookmark);
      const cp = target.closest<HTMLButtonElement>("[data-copy-ref]");
      if (cp) void copyVerse(cp);
    };
  }
}

document.addEventListener("astro:page-load", init);
