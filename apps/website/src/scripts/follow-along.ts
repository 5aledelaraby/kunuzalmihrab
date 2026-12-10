/**
 * Follow along: while a surah plays, the ayah being recited is highlighted and kept in view on any
 * page that shows it (surah, juz and page views). Timing comes from /audio-timing/… (MP3Quran
 * ayat timing, for the recitations that have it); without timing nothing happens.
 * Scrolling by hand pauses the automatic scrolling for a few seconds. When the player moves on to
 * the next surah while the reader is on the surah page being recited, the page follows to it.
 */
import { navigate } from "astro:transitions/client";

interface TimedAyah {
  ayah: number;
  start: number;
  end: number;
  /** Quran.com recitations: [word position, start, end] in milliseconds. */
  words?: [number, number, number][];
}
interface AudioTime {
  recitationId: number;
  surah: number;
  ms: number;
}

const timings = new Map<string, Promise<TimedAyah[] | null>>();
let currentId: string | null = null;
let lastUserScroll = 0;
const FOLLOW_PAUSE_MS = 4000;

function timingFor(recitationId: number, surah: number): Promise<TimedAyah[] | null> {
  const key = `${recitationId}:${surah}`;
  let p = timings.get(key);
  if (!p) {
    p = fetch(`/audio-timing/${recitationId}/${surah}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<{ ayahs: TimedAyah[] }>).then((b) => b.ayahs) : null))
      .catch((err: unknown) => {
        console.warn("[kunuz-al-mihrab] ayah timing unavailable", err);
        timings.delete(key); // try again later
        return null;
      });
    timings.set(key, p);
  }
  return p;
}

function ayahAt(ayahs: TimedAyah[], ms: number): number | null {
  let lo = 0;
  let hi = ayahs.length - 1;
  if (hi < 0 || ms < (ayahs[0]?.start ?? 0)) return null;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((ayahs[mid]?.start ?? 0) <= ms) lo = mid;
    else hi = mid - 1;
  }
  return ayahs[lo]?.ayah ?? null;
}

let currentWord: HTMLElement | null = null;
const LETTER = /[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FF]/;

/** Wraps each word of an ayah's Uthmani text in a span (once); pause marks join the word before. */
function words(el: HTMLElement): HTMLElement[] {
  const t = el.querySelector<HTMLElement>('.ayah-text[data-script="uthmani"] .t');
  if (!t) return [];
  if (!t.dataset.words) {
    const frag = document.createDocumentFragment();
    let last: HTMLElement | null = null;
    let space = "";
    let n = 0;
    for (const part of (t.textContent ?? "").split(/(\s+)/)) {
      if (part === "") continue;
      if (/^\s+$/.test(part)) {
        space += part;
      } else if (!LETTER.test(part) && last) {
        last.append(space + part); // a pause mark belongs to the word before it
        space = "";
      } else {
        if (space) frag.append(space);
        space = "";
        const w = document.createElement("span");
        w.className = "w";
        w.dataset.w = String(++n);
        w.textContent = part;
        frag.append(w);
        last = w;
      }
    }
    if (space) frag.append(space);
    t.replaceChildren(frag);
    t.dataset.words = String(n);
  }
  return [...t.querySelectorAll<HTMLElement>(".w")];
}

let mushafWord: Element | null = null;
function showWord(surah: number, timed: TimedAyah, ms: number) {
  const seg = timed.words?.find((w) => w[1] <= ms && ms < w[2]);
  // Mushaf page view (scripts/mushaf.ts) draws its words after loading, and its words carry
  // Quran Foundation's own positions, so it is checked on every tick.
  const key = `${surah}:${timed.ayah}`;
  document
    .querySelectorAll<HTMLElement>(`.mw[data-key="${key}"]:not(.is-reciting)`)
    .forEach((w) => w.classList.add("is-reciting"));
  const mw = seg ? document.querySelector(`.mw[data-key="${key}"][data-w="${seg[0]}"]`) : null;
  if (mw !== mushafWord) {
    mushafWord?.classList.remove("is-word");
    mw?.classList.add("is-word");
    mushafWord = mw;
  }
  const el = document.getElementById(`v${surah}-${timed.ayah}`);
  const next = seg && el ? (words(el)[seg[0] - 1] ?? null) : null;
  if (next === currentWord) return;
  currentWord?.classList.remove("is-word");
  next?.classList.add("is-word");
  currentWord = next;
}

function clear() {
  if (currentId) document.getElementById(currentId)?.classList.remove("is-reciting");
  currentWord?.classList.remove("is-word");
  currentWord = null;
  currentId = null;
  document
    .querySelectorAll(".mw.is-reciting, .mw.is-word")
    .forEach((w) => w.classList.remove("is-reciting", "is-word"));
  mushafWord = null;
}

function show(surah: number, ayah: number) {
  const id = `v${surah}-${ayah}`;
  if (id === currentId) return;
  const wasHere = currentId !== null && !!document.getElementById(currentId);
  clear();
  const el = document.getElementById(id);
  if (!el) {
    // On a mushaf page, the recitation moved past its last ayah: turn the page.
    const pg = /^\/(ar|en)\/quran\/page\/(\d{1,3})$/.exec(location.pathname);
    if (pg && wasHere && Number(pg[2]) < 604) void navigate(`/${pg[1]}/quran/page/${Number(pg[2]) + 1}`);
    return;
  }
  currentId = id;
  el.classList.add("is-reciting");
  const mw = [...document.querySelectorAll<HTMLElement>(`.mw[data-key="${surah}:${ayah}"]`)];
  mw.forEach((w) => w.classList.add("is-reciting"));
  const target = el.offsetParent ? el : (mw[0] ?? el);
  if (Date.now() - lastUserScroll > FOLLOW_PAUSE_MS && target.offsetParent) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }
}

let latest = 0;
let lastSurah: number | null = null;
window.addEventListener("kunuz:audio-time", (e) => {
  const d = (e as CustomEvent<AudioTime | null>).detail;
  if (!d) return clear();
  const onPage = /^\/(ar|en)\/quran\/(\d{1,3})$/.exec(location.pathname);
  if (lastSurah !== null && d.surah !== lastSurah && onPage && Number(onPage[2]) === lastSurah) {
    lastSurah = d.surah;
    void navigate(`/${onPage[1]}/quran/${d.surah}`);
    return;
  }
  lastSurah = d.surah;
  const tick = ++latest;
  void timingFor(d.recitationId, d.surah).then((ayahs) => {
    if (tick !== latest) return;
    const ayah = ayahs ? ayahAt(ayahs, d.ms) : null;
    if (ayah === null) clear();
    else {
      show(d.surah, ayah);
      const timed = ayahs?.find((x) => x.ayah === ayah);
      if (timed?.words?.length) showWord(d.surah, timed, d.ms);
    }
  });
});

for (const type of ["wheel", "touchmove", "keydown"] as const)
  window.addEventListener(type, () => (lastUserScroll = Date.now()), { passive: true });
// Arriving on a reading page (or tapping the player's title there): show the ayah being recited now.
document.addEventListener("astro:after-swap", () => {
  currentId = null;
  currentWord = null;
  mushafWord = null;
  lastUserScroll = 0;
});
window.addEventListener("kunuz:follow-now", () => {
  lastUserScroll = 0;
  const el = currentId ? document.getElementById(currentId) : null;
  el?.scrollIntoView({ block: "center", behavior: "smooth" });
});
