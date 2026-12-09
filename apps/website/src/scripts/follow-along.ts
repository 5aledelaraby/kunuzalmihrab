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

function clear() {
  if (currentId) document.getElementById(currentId)?.classList.remove("is-reciting");
  currentId = null;
}

function show(surah: number, ayah: number) {
  const id = `v${surah}-${ayah}`;
  if (id === currentId) return;
  clear();
  const el = document.getElementById(id);
  if (!el) return;
  currentId = id;
  el.classList.add("is-reciting");
  if (Date.now() - lastUserScroll > FOLLOW_PAUSE_MS) {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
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
    else show(d.surah, ayah);
  });
});

for (const type of ["wheel", "touchmove", "keydown"] as const)
  window.addEventListener(type, () => (lastUserScroll = Date.now()), { passive: true });
// Arriving on a reading page (or tapping the player's title there): show the ayah being recited now.
document.addEventListener("astro:after-swap", () => {
  currentId = null;
  lastUserScroll = 0;
});
window.addEventListener("kunuz:follow-now", () => {
  lastUserScroll = 0;
  const el = currentId ? document.getElementById(currentId) : null;
  el?.scrollIntoView({ block: "center", behavior: "smooth" });
});
