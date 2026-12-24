/**
 * Quran navigation drawer (components/SurahNav.astro): tabs, search, and the ayah / page lists.
 * Ayah links go to the ayah on the surah page; page links to the mushaf page.
 */
import { normalizeArabic } from "@mihrab/search";
import { fullLocale } from "../lib/ayah-link";

const fmt = (n: number, ar: boolean) => (ar ? n.toLocaleString("ar-EG") : String(n));

function fill(nav: HTMLElement, tab: string) {
  const list = nav.querySelector<HTMLOListElement>(`[data-nav-list="${tab}"]`);
  if (!list || list.dataset.filled) return;
  const locale = nav.dataset.locale ?? "ar";
  const ar = locale === "ar";
  const frag = document.createDocumentFragment();
  if (tab === "ayah") {
    const surah = Number(nav.dataset.surah);
    const counts = JSON.parse(nav.dataset.counts ?? "[]") as number[];
    for (let a = 1; a <= (counts[surah - 1] ?? 0); a++) {
      const li = document.createElement("li");
      li.dataset.q = String(a);
      const link = document.createElement("a");
      link.href = `/${locale}/quran/${surah}#v${surah}-${a}`;
      link.textContent = fmt(a, ar);
      li.append(link);
      frag.append(li);
    }
    list.classList.add("nav-grid");
  } else if (tab === "page") {
    for (let p = 1; p <= 604; p++) {
      const li = document.createElement("li");
      li.dataset.q = String(p);
      const link = document.createElement("a");
      link.href = `/${fullLocale(locale)}/quran/page/${p}`;
      link.textContent = fmt(p, ar);
      li.append(link);
      frag.append(li);
    }
  }
  list.append(frag);
  list.dataset.filled = "1";
}

function show(nav: HTMLElement, tab: string) {
  nav.querySelectorAll<HTMLButtonElement>("[data-nav-tab]").forEach((b) => {
    b.setAttribute("aria-selected", String(b.dataset.navTab === tab));
  });
  nav.querySelectorAll<HTMLElement>("[data-nav-list]").forEach((l) => (l.hidden = l.dataset.navList !== tab));
  fill(nav, tab);
  const input = nav.querySelector<HTMLInputElement>("[data-nav-search]");
  if (input) {
    input.value = "";
    input.placeholder = (tab === "surah" ? input.dataset.phSurah : input.dataset.phNum) ?? "";
    filter(nav);
  }
}

/** Arabic digits typed on a phone keyboard count as numbers too. */
const digits = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

function filter(nav: HTMLElement) {
  const input = nav.querySelector<HTMLInputElement>("[data-nav-search]");
  const list = nav.querySelector<HTMLElement>("[data-nav-list]:not([hidden])");
  if (!input || !list) return;
  const q = normalizeArabic(digits(input.value.trim()).toLowerCase());
  list.querySelectorAll<HTMLLIElement>("li").forEach((li) => {
    const hay = li.dataset.q ?? "";
    li.hidden =
      q !== "" &&
      !(/^\d+$/.test(q)
        ? hay.split(" ")[0] === q || hay.split(" ")[0]?.startsWith(q)
        : normalizeArabic(hay).includes(q));
  });
}

document.addEventListener("click", (e) => {
  const el = e.target as Element | null;
  const tab = el?.closest<HTMLButtonElement>("[data-nav-tab]");
  const nav = el?.closest<HTMLElement>("[data-surah-nav]");
  if (tab && nav) return show(nav, tab.dataset.navTab ?? "surah");
  // A link inside: close the drawer (same-page ayah links would otherwise leave it open).
  if (el?.closest("[data-surah-nav] .nav-list a") && nav) (nav as HTMLDetailsElement).open = false;
});
document.addEventListener("input", (e) => {
  const input = (e.target as Element | null)?.closest<HTMLInputElement>("[data-nav-search]");
  const nav = input?.closest<HTMLElement>("[data-surah-nav]");
  if (nav) filter(nav);
});
document.addEventListener(
  "toggle",
  (e) => {
    const nav = e.target as HTMLElement;
    if (!nav.matches?.("details[data-surah-nav]") || !(nav as HTMLDetailsElement).open) return;
    nav.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "center" });
  },
  true,
);
