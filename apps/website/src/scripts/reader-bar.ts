/**
 * Reading bar (components/ReaderBar.astro): keeps page / juz / hizb in step with what is at the top
 * of the screen, opens another surah from the picker, and opens the reader settings.
 */

const fmt = (n: number) => (document.documentElement.lang === "ar" ? n.toLocaleString("ar-EG") : String(n));
/** Where the bar folds on the way down, and where it opens again on the way up. Folding makes the page a
 *  little shorter and the browser moves it back by as much: with one line for both, a page left at that line
 *  folded and opened for ever. */
const FOLD = 160;
const OPEN = 110;
let raf = 0;
let last = "";

function update() {
  raf = 0;
  const bar = document.querySelector<HTMLElement>("[data-reader-bar]");
  if (!bar) return;
  // Full bar (with the view tabs) at the top of the page; compact once reading has started.
  const folded = bar.classList.contains("is-compact");
  const compact = window.scrollY > (folded ? OPEN : FOLD);
  if (folded !== compact) bar.classList.toggle("is-compact", compact);
  const top = bar.getBoundingClientRect().bottom + 8;
  // What is shown now: mushaf pages in reading view, ayahs otherwise.
  const items = document.querySelectorAll<HTMLElement>(
    ".mushaf-wrap:not([hidden]) [data-mushaf], [data-verses]:not([hidden]) .ayah[data-page]",
  );
  let hit: HTMLElement | null = null;
  for (const el of items) {
    if (el.getBoundingClientRect().bottom > top) {
      hit = el;
      break;
    }
  }
  if (!hit) return;
  const page = Number(hit.dataset.page ?? hit.dataset.mushaf);
  const juz = Number(hit.dataset.juz);
  const hizb = Number(hit.dataset.hizb);
  const surah = Number(hit.dataset.surah);
  const sig = `${page}|${juz}|${hizb}|${surah}`;
  if (sig === last) return;
  last = sig;
  const p = bar.querySelector<HTMLElement>("[data-rb-page]");
  const d = bar.querySelector<HTMLElement>("[data-rb-div]");
  if (p && page) p.textContent = `${p.dataset.label} ${fmt(page)}`;
  if (d && juz && hizb)
    d.textContent = `${d.dataset.juzLabel} ${fmt(juz)} / ${d.dataset.hizbLabel} ${fmt(hizb)}`;
  const label = bar.querySelector<HTMLElement>("[data-rb-surah-label]");
  const names = JSON.parse(bar.querySelector<HTMLElement>("[data-names]")?.dataset.names ?? "[]") as string[];
  if (label && surah && names[surah - 1]) {
    label.textContent = `${fmt(surah)}. ${names[surah - 1]}`;
    const nav = bar.querySelector<HTMLElement>("[data-surah-nav]");
    if (nav && nav.dataset.surah !== String(surah)) {
      nav.dataset.surah = String(surah);
      const ayahs = nav.querySelector<HTMLElement>('[data-nav-list="ayah"]');
      if (ayahs) {
        ayahs.replaceChildren();
        delete ayahs.dataset.filled;
      }
    }
  }
}

const schedule = () => {
  if (!raf) raf = requestAnimationFrame(update);
};
window.addEventListener("scroll", schedule, { passive: true });
window.addEventListener("resize", schedule);
window.addEventListener("kunuz:view", () => {
  last = "";
  schedule();
});

document.addEventListener("click", (e) => {
  const gear = (e.target as Element | null)?.closest("[data-open-settings]");
  if (!gear) return;
  const panel = document.querySelector<HTMLDetailsElement>("details[data-settings]");
  // After the "tap outside closes panels" handler (scripts/panels.ts) has run for this click.
  const wasOpen = panel?.open ?? false;
  if (panel) window.setTimeout(() => (panel.open = !wasOpen));
});

document.addEventListener("astro:page-load", () => {
  last = "";
  schedule();
});
