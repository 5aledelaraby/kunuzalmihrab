/**
 * Follow along: while a surah plays, the ayah being recited is highlighted and kept in view on any
 * page that shows it (surah, juz and page views). Timing comes from /audio-timing/… (MP3Quran
 * ayat timing, for the recitations that have it); without timing nothing happens.
 * Scrolling by hand stops the automatic scrolling; a pill above the player then says which ayah is
 * being recited and brings it back into view (following resumes, also when the reader scrolls back
 * to it). When the player moves on to the next surah while the reader is on the surah page being
 * recited, the page follows to it.
 */
import { navigate } from "astro:transitions/client";
import { ui, uiNumber } from "../lib/ui-text";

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
/** False once the reader scrolls by hand while a recitation is followed. */
let following = true;
let lastShown: { surah: number; ayah: number } | null = null;
let pill: HTMLButtonElement | null = null;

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

/**
 * Lights the ayah's words on the mushaf page (scripts/mushaf.ts draws pages as they come near the
 * screen, so this runs on every tick). The first and last lit word of each line get rounded ends.
 */
function markMushaf(key: string) {
  const fresh = document.querySelectorAll<HTMLElement>(`.mw[data-key="${key}"]:not(.is-reciting)`);
  if (!fresh.length) return;
  fresh.forEach((w) => w.classList.add("is-reciting"));
  document.querySelectorAll<HTMLElement>(`.mw[data-key="${key}"]`).forEach((w) => {
    const lit = (x: Element | null) => !!x?.classList.contains("is-reciting");
    w.classList.toggle("rs", !lit(w.previousElementSibling));
    w.classList.toggle("re", !lit(w.nextElementSibling));
  });
}

let mushafWord: Element | null = null;
function showWord(surah: number, timed: TimedAyah, ms: number) {
  const seg = timed.words?.find((w) => w[1] <= ms && ms < w[2]);
  // Mushaf page view (scripts/mushaf.ts) draws its words after loading, and its words carry
  // Quran Foundation's own positions, so it is checked on every tick.
  const key = `${surah}:${timed.ayah}`;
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

function targetOf(surah: number, ayah: number): HTMLElement | null {
  const el = document.getElementById(`v${surah}-${ayah}`);
  if (el?.offsetParent) return el;
  return document.querySelector<HTMLElement>(`.mw[data-key="${surah}:${ayah}"]`);
}

function hidePill() {
  pill?.remove();
  pill = null;
}

/** The pill shows only while the reader is away from the ayah being recited. */
function updatePill() {
  if (!lastShown) return hidePill();
  const target = targetOf(lastShown.surah, lastShown.ayah);
  if (!target) return hidePill();
  const r = target.getBoundingClientRect();
  const bar = document.querySelector<HTMLElement>(".player")?.getBoundingClientRect().top ?? innerHeight;
  const visible = r.bottom > 90 && r.top < bar - 40;
  if (visible) {
    following = true;
    return hidePill();
  }
  if (following) return hidePill();
  const arrow = r.top < 0 ? "↑" : "↓";
  if (!pill) {
    pill = document.createElement("button");
    pill.type = "button";
    pill.className = "follow-pill";
    pill.addEventListener("click", () => {
      following = true;
      const t = lastShown ? targetOf(lastShown.surah, lastShown.ayah) : null;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      t?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      hidePill();
    });
    document.body.append(pill);
  }
  pill.textContent = `${arrow} ${ui("player.backToAyah", { n: uiNumber(lastShown.ayah) })}`;
  pill.style.insetBlockEnd = `${Math.max(12, innerHeight - bar + 12)}px`;
}

function clear() {
  if (currentId) document.getElementById(currentId)?.classList.remove("is-reciting");
  currentWord?.classList.remove("is-word");
  currentWord = null;
  currentId = null;
  document
    .querySelectorAll(".mw.is-reciting, .mw.is-word")
    .forEach((w) => w.classList.remove("is-reciting", "is-word", "rs", "re"));
  mushafWord = null;
  lastShown = null;
  hidePill();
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
  lastShown = { surah, ayah };
  el.classList.add("is-reciting");
  markMushaf(`${surah}:${ayah}`);
  const mw = [...document.querySelectorAll<HTMLElement>(`.mw[data-key="${surah}:${ayah}"]`)];
  const target = el.offsetParent ? el : (mw[0] ?? el);
  if (following && target.offsetParent) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }
  updatePill();
}

let latest = 0;
let lastSurah: number | null = null;
window.addEventListener("kunuz:audio-time", (e) => {
  const d = (e as CustomEvent<AudioTime | null>).detail;
  if (!d) return clear();
  const onPage = /^\/([a-z]{2})\/quran\/(\d{1,3})$/.exec(location.pathname);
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
      markMushaf(`${d.surah}:${ayah}`);
      const timed = ayahs?.find((x) => x.ayah === ayah);
      if (timed?.words?.length) showWord(d.surah, timed, d.ms);
    }
  });
});

// Scrolling by hand (not the page's own smooth scrolling) stops the following.
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);
const byHand = () => {
  if (lastShown) following = false;
};
window.addEventListener("wheel", byHand, { passive: true });
window.addEventListener("touchmove", byHand, { passive: true });
// «Back to the top» (scripts/to-top.ts) leaves the ayah as well.
window.addEventListener("kunuz:left-ayah", byHand);
window.addEventListener("keydown", (e) => {
  const t = e.target as HTMLElement | null;
  if (SCROLL_KEYS.has(e.key) && !t?.closest("input, textarea, select, [contenteditable]")) byHand();
});
let pillFrame = 0;
window.addEventListener(
  "scroll",
  () => {
    if (!lastShown || pillFrame) return;
    pillFrame = requestAnimationFrame(() => {
      pillFrame = 0;
      updatePill();
    });
  },
  { passive: true },
);
// Arriving on a reading page (or tapping the player's title there): show the ayah being recited now.
document.addEventListener("astro:after-swap", () => {
  currentId = null;
  currentWord = null;
  mushafWord = null;
  lastShown = null;
  following = true;
  hidePill();
});
window.addEventListener("kunuz:follow-now", (e) => {
  following = true;
  hidePill();
  if ((e as CustomEvent<{ scroll?: boolean } | null>).detail?.scroll === false) return;
  const el = lastShown ? targetOf(lastShown.surah, lastShown.ayah) : null;
  el?.scrollIntoView({ block: "center", behavior: "smooth" });
});
