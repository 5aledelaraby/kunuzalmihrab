/**
 * Reading-page behaviour (progressive enhancement; the text is fully readable without it):
 * font size, reading mode, script, bookmarks, copy, reading history and last position.
 */
import { audioPlaying, whenAudioIdle } from "../lib/audio-busy";
import { ayahPath } from "../lib/ayah-link";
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
    if (label) {
      b.title = label;
      b.setAttribute("aria-label", label);
    }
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

/** The ayah's Uthmani text (kept in data-text once the mushaf font has drawn it). */
function verseText(article: HTMLElement | null): string {
  const t = article?.querySelector<HTMLElement>('.ayah-text[data-script="uthmani"] .t');
  return (t?.dataset.text ?? t?.textContent ?? "").trim();
}

async function copyVerse(btn: HTMLButtonElement) {
  const article = btn.closest<HTMLElement>("[data-verse]");
  const text = verseText(article);
  const ref = btn.dataset.copyRef ?? "";
  try {
    await navigator.clipboard.writeText(`﴿${text}﴾ ${ref}`);
    done(btn);
  } catch (err) {
    console.warn("[kunuz-al-mihrab] clipboard unavailable", err);
  }
}

/** A short "done" mark on an icon button (copied, link copied). */
function done(from: HTMLElement) {
  // From the «⋯» menu (which closes), the mark is shown on the «⋯» button instead.
  const btn = from.closest(".ab-more")?.querySelector<HTMLElement>("summary") ?? from;
  // Pressed again while the mark still shows: the button's own title must not be lost.
  if (btn.classList.contains("is-done")) return;
  if (btn !== from) btn.dataset.done = from.dataset.done ?? "✓";
  btn.classList.add("is-done");
  const title = btn.title;
  btn.title = btn.dataset.done ?? "✓";
  const tip = document.createElement("span");
  tip.className = "ab-tip";
  tip.setAttribute("role", "status");
  tip.textContent = btn.dataset.done ?? "✓";
  btn.append(tip);
  window.setTimeout(() => {
    btn.classList.remove("is-done");
    btn.title = title;
    tip.remove();
  }, 1800);
}

async function copyLink(btn: HTMLButtonElement) {
  const [s, a] = (btn.dataset.copyLink ?? "").split(":");
  const url = location.origin + ayahPath(s ?? "", a ?? "");
  try {
    await navigator.clipboard.writeText(url);
    const more = btn.closest<HTMLDetailsElement>("details");
    const summary = more?.querySelector<HTMLButtonElement>("summary");
    if (more) more.open = false;
    if (summary) done(summary as unknown as HTMLButtonElement);
  } catch (err) {
    console.warn("[kunuz-al-mihrab] clipboard unavailable", err);
  }
}

// One ayah menu open at a time; a tap elsewhere closes it.
document.addEventListener("click", (e) => {
  const inside = (e.target as Element | null)?.closest("details.ab-more");
  document.querySelectorAll<HTMLDetailsElement>("details.ab-more[open]").forEach((d) => {
    if (d !== inside) d.open = false;
  });
});

/** Share an ayah: the phone's share sheet when there is one, otherwise copy its link. */
async function shareVerse(btn: HTMLButtonElement) {
  const key = btn.dataset.shareAyah ?? "";
  const [s, a] = key.split(":");
  const article = btn.closest<HTMLElement>("[data-verse]");
  const text = verseText(article);
  const url = location.origin + ayahPath(s ?? "", a ?? "");
  const body = `﴿${text}﴾ ${btn.dataset.shareRef ?? ""}`;
  try {
    if (navigator.share) await navigator.share({ text: body, url });
    else {
      await navigator.clipboard.writeText(`${body}\n${url}`);
      done(btn);
    }
  } catch (err) {
    if (!(err instanceof DOMException && err.name === "AbortError"))
      console.warn("[kunuz-al-mihrab] share unavailable", err);
  }
}

let observer: IntersectionObserver | null = null;

/** An ayah that ends higher than this (px from the top) has been read. */
const PAST = 150;

// A link opened now lands on its ayah; going back or reloading keeps the scroll the browser restores.
let arrived = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)
  ?.type;
document.addEventListener("astro:before-preparation", (e) => {
  arrived =
    (e as Event & { navigationType?: string }).navigationType === "traverse" ? "back_forward" : "navigate";
});

/**
 * The page opened at an ayah (#v18-24): the ayahs above it are drawn as they come near the screen and
 * change height, and Safari does not make up for it, so the ayah would slide away. Keeps it in its place
 * for a moment, until the reader touches the page. Returns that ayah, and whether it is still held.
 */
function holdArrival(): { key: string; held: () => boolean } | null {
  const ayah = /^#v\d{1,3}-\d{1,3}$/.test(location.hash)
    ? document.getElementById(location.hash.slice(1))
    : null;
  const key = ayah?.dataset.verse;
  if (!ayah || !key || !ayah.offsetParent || arrived !== "navigate" || audioPlaying()) return null;
  const px = (v: string) => parseFloat(v) || 0;
  const place =
    px(getComputedStyle(document.documentElement).scrollPaddingTop) +
    px(getComputedStyle(ayah).scrollMarginTop);
  const hands = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
  let held = true;
  const free = () => {
    held = false;
    for (const h of hands) removeEventListener(h, free);
  };
  for (const h of hands) addEventListener(h, free, { passive: true });
  void (async () => {
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => setTimeout(r, 250));
      if (!held || !ayah.isConnected || audioPlaying()) break;
      if (Math.abs(ayah.getBoundingClientRect().top - place) > 4)
        ayah.scrollIntoView({ block: "start", behavior: "instant" });
    }
    free();
  })();
  return { key, held: () => held };
}

function trackReading() {
  observer?.disconnect();
  const verses = [...document.querySelectorAll<HTMLElement>("[data-verse]")];
  if (verses.length === 0) return;
  let lastSaved = "";
  let savedAt = 0;
  let pending = "";
  let waiting = false;
  const save = (key: string) => {
    const el = document.querySelector<HTMLElement>(`[data-verse="${key}"]`);
    if (!el || key === lastSaved) return;
    savedAt = Date.now();
    lastSaved = key;
    const surah = Number(key.split(":")[0]);
    const url = `${location.pathname}#${el.id}`;
    write(KEYS.lastRead, { key, url, at: Date.now() });
    pushCapped<HistoryEntry>(
      KEYS.history,
      { surah, key, url, at: Date.now() },
      (a, b) => a.surah === b.surah,
      50,
    );
  };
  const arrival = holdArrival();
  if (arrival) save(arrival.key);
  // The ayahs now in the reading band. The place is the first of them, not the last one that came in:
  // the next ayah comes in from below while the reader is still on this one.
  const inBand = new Set<HTMLElement>();
  observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) inBand.add(e.target as HTMLElement);
        else inBand.delete(e.target as HTMLElement);
      }
      if (arrival?.held()) return;
      // On a short screen the band begins above the place where a link puts its ayah: the last line of the
      // ayah before it does not count.
      const top =
        verses.find((v) => inBand.has(v) && v.getBoundingClientRect().bottom > PAST) ??
        verses.find((v) => inBand.has(v));
      const key = top?.dataset.verse;
      if (!key) return;
      if (key === lastSaved) {
        pending = "";
        return;
      }
      // While the recitation plays, the page scrolls with it: keep the place every 15 seconds at
      // most instead of at every ayah, and the last place once the recitation stops.
      if (audioPlaying() && Date.now() - savedAt < 15_000) {
        pending = key;
        if (!waiting) {
          waiting = true;
          whenAudioIdle(() => {
            waiting = false;
            if (pending) save(pending);
            pending = "";
          });
        }
        return;
      }
      pending = "";
      save(key);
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
      if (cp) return void copyVerse(cp);
      const sh = target.closest<HTMLButtonElement>("[data-share-ayah]");
      if (sh) return void shareVerse(sh);
      const cl = target.closest<HTMLButtonElement>("[data-copy-link]");
      if (cl) void copyLink(cl);
    };
  }
}

document.addEventListener("astro:page-load", init);

/** «مشاركة السورة»: the phone's share sheet with the surah's page, or the link copied. */
document.addEventListener("click", (e) => {
  const b = (e.target as Element | null)?.closest<HTMLButtonElement>("[data-share-surah]");
  if (!b) return;
  const url = location.origin + (b.dataset.shareSurah || location.pathname);
  const ar = document.documentElement.lang === "ar";
  const name =
    document.querySelector<HTMLElement>(".rb-surah summary, .surah-intro h1")?.textContent?.trim() ?? "";
  const title = name.replace(/^[\d٠-٩]+\.\s*/, "").split(" — ")[0] || document.title;
  const text = ar ? `${title} — كنوز المحراب` : `${title} — Kunuz Al Mihrab`;
  if (navigator.share) {
    void navigator.share({ title: text, text, url }).catch(() => undefined);
    return;
  }
  // The button is an icon: the mark goes beside it, never in its place.
  void navigator.clipboard?.writeText(url).then(() => done(b));
});
