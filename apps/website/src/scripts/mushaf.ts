/**
 * Mushaf "reading" view (components/MushafPage.astro): words come from Quran Foundation
 * (/qf/verses/by_page/…, mushaf 1 = QCF V2) with their line numbers, and each word is drawn with
 * that page's QCF font, so lines match the printed Madani Mushaf. Empty lines are the surah
 * heading and bismillah slots. While the page font loads, the Unicode text is shown.
 * Tapping a word selects its ayah (listen from there, open its tafsir).
 */
import { pageFont, pageVerses, type QVerse, type QWord } from "../lib/qcf";
import { mushafBoxOf, OPEN_MUSHAF } from "../lib/mushaf-at";
import { openShare, refOf } from "./share-card";
import { ui, uiNumber } from "../lib/ui-text";

const VIEW_KEY = "kunuz:v1:page-view";
const BISMILLAH = "بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ";

function view(): "mushaf" | "ayahs" {
  const fallback =
    document.querySelector<HTMLElement>("[data-mushaf-wrap]")?.dataset.defaultView === "mushaf"
      ? "mushaf"
      : "ayahs";
  try {
    const v = localStorage.getItem(VIEW_KEY);
    return v === "mushaf" || v === "ayahs" ? v : fallback;
  } catch {
    return fallback;
  }
}

function heading(kind: "name" | "bismillah", surah: number, names: Record<string, string>): HTMLElement {
  const el = document.createElement("div");
  el.className = `mushaf-line mushaf-${kind}`;
  if (kind === "name") {
    // The surah's name in Quran Foundation's calligraphic surah-name font, in its frame.
    const sn = document.createElement("span");
    sn.className = "sn";
    sn.setAttribute("role", "img");
    sn.setAttribute("aria-label", `${ui("quran.surah")} ${names[surah] ?? ""}`);
    // The font draws «سورة» from "surah" and the name from its number; written in this order
    // (left to right) the line reads «سورة الكهف» from the right, as in the printed mushaf.
    sn.textContent = `${String(surah).padStart(3, "0")} surah`;
    el.append(sn);
  } else el.textContent = BISMILLAH;
  return el;
}

/**
 * A surah's last line is centred, with a little room around each word. When it is as long as the others
 * (al-Mulk, page 564) that room would push its ends off the page, so it is spread like any full line.
 */
const lineWidth = new ResizeObserver((entries) => {
  for (const e of entries) fitLastLines(e.target as HTMLElement);
});
function fitLastLines(host: HTMLElement) {
  for (const row of host.querySelectorAll<HTMLElement>("[data-last-line]")) {
    row.classList.add("is-short");
    // The words' own boxes: what a drawing reaches past its box (Safari counts it as overflow) is not length.
    const first = row.firstElementChild!.getBoundingClientRect();
    const last = row.lastElementChild!.getBoundingClientRect();
    if (first.right - last.left > row.clientWidth) row.classList.remove("is-short");
  }
}

async function render(box: HTMLElement) {
  const page = Number(box.dataset.mushaf);
  const only = box.dataset.only ? Number(box.dataset.only) : null;
  const names = JSON.parse(box.closest<HTMLElement>("[data-mushaf-wrap]")?.dataset.names ?? "{}") as Record<
    string,
    string
  >;
  const host = box.querySelector<HTMLElement>("[data-lines]")!;
  if (host.dataset.page === String(page)) return;
  host.dataset.page = String(page);
  host.textContent = "…";
  const fontReady = pageFont(page);
  let verses: QVerse[];
  try {
    verses = await pageVerses(page);
  } catch {
    // Without the service the ayah view is shown instead.
    delete host.dataset.page;
    show("ayahs");
    return;
  }
  const total = page <= 2 ? 8 : 15;
  const lines = new Map<number, { key: string; w: QWord }[]>();
  const firstLine = new Map<number, number>(); // surah → line of its ayah 1
  let lastSurah = 0;
  for (const v of verses) {
    const [s, a] = v.verse_key.split(":").map(Number) as [number, number];
    lastSurah = Math.max(lastSurah, s);
    if (only !== null && s !== only) continue;
    for (const w of v.words) {
      if (w.page_number !== page) continue;
      if (a === 1 && !firstLine.has(s)) firstLine.set(s, w.line_number);
      const list = lines.get(w.line_number) ?? [];
      list.push({ key: v.verse_key, w });
      lines.set(w.line_number, list);
    }
  }
  const used = [...lines.keys()];
  const minLine = Math.min(...used);
  const maxLine = Math.max(...used);
  const frag = document.createDocumentFragment();
  let trailing = 0;
  for (let ln = 1; ln <= total; ln++) {
    const words = lines.get(ln);
    if (!words) {
      // A heading slot: belongs to the next surah that starts below it on this page, or to the next page.
      let target: number | null = null;
      for (const [s, l] of firstLine)
        if (l > ln && (target === null || l < (firstLine.get(target) ?? 99))) target = s;
      if (target !== null) {
        const d = (firstLine.get(target) ?? 0) - ln;
        if (d > 2) continue; // only the two slots right above a surah are its heading
        const hasBismillah = target !== 1 && target !== 9;
        frag.append(heading(d === 1 && hasBismillah ? "bismillah" : "name", target, names));
      } else if (only === null && ln > maxLine) {
        const next = lastSurah + 1;
        if (next <= 114) frag.append(heading(trailing === 0 ? "name" : "bismillah", next, names));
        trailing++;
      }
      continue;
    }
    if (only !== null && (ln < minLine || ln > maxLine)) continue;
    const row = document.createElement("div");
    row.className = "mushaf-line";
    // The last line before a heading (end of a surah) is centred, like the printed mushaf.
    const nextEmpty = ln < total && !lines.has(ln + 1);
    if (
      nextEmpty ||
      (ln === total && lastSurah === 114) ||
      (only !== null && ln === maxLine && maxLine < total)
    ) {
      row.classList.add("is-short");
      row.dataset.lastLine = "";
    }
    for (const { key, w } of words) {
      const span = document.createElement("span");
      span.className = w.char_type_name === "end" ? "mw mw-end" : "mw";
      span.dataset.key = key;
      if (w.char_type_name !== "end") span.dataset.w = String(w.position);
      span.dataset.code = w.code_v2;
      span.textContent = w.text_qpc_hafs;
      row.append(span);
    }
    frag.append(row);
  }
  host.replaceChildren(frag);
  lineWidth.observe(host);
  if (await fontReady) {
    host.style.setProperty("--qcf", `qcf-p${page}`);
    host.querySelectorAll<HTMLElement>(".mw").forEach((s) => {
      s.textContent = s.dataset.code ?? s.textContent;
    });
    host.classList.add("is-qcf");
    fitLastLines(host);
  }
}

let io: IntersectionObserver | null = null;

function show(mode: "mushaf" | "ayahs") {
  const wrap = document.querySelector<HTMLElement>("[data-mushaf-wrap]");
  if (!wrap) return;
  const list = document.querySelector<HTMLElement>("[data-verses]");
  wrap.hidden = mode !== "mushaf";
  document.querySelector(".reading")?.classList.toggle("view-mushaf", mode === "mushaf");
  document.querySelectorAll<HTMLButtonElement>("[data-view-switch] [data-view]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.view === mode));
  });
  if (list) list.hidden = mode === "mushaf";
  io?.disconnect();
  if (mode === "mushaf") {
    // Pages are drawn as they come near the screen (each page has its own font).
    io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            io?.unobserve(e.target);
            void render(e.target as HTMLElement);
          }
      },
      { rootMargin: "1200px 0px" },
    );
    wrap.querySelectorAll<HTMLElement>("[data-mushaf]").forEach((b) => io?.observe(b));
  }
  window.dispatchEvent(new CustomEvent("kunuz:view", { detail: mode }));
}

function select(word: HTMLElement) {
  const key = word.dataset.key ?? "";
  document.querySelectorAll(".mw.is-selected").forEach((e) => e.classList.remove("is-selected"));
  document
    .querySelectorAll<HTMLElement>(`.mw[data-key="${key}"]`)
    .forEach((e) => e.classList.add("is-selected"));
  const bar = document.querySelector<HTMLElement>("[data-mushaf-bar]");
  if (!bar) return;
  const [s, a] = key.split(":");
  const ar = document.documentElement.lang === "ar";
  bar.querySelector<HTMLElement>("[data-bar-label]")!.textContent =
    `${ar ? "الآية" : ui("quran.ayah")} ${uiNumber(Number(a))}`;
  bar.querySelector<HTMLElement>("[data-bar-play]")!.dataset.playAyah = key;
  bar.querySelector<HTMLElement>("[data-bar-share]")!.dataset.key = key;
  bar.querySelector<HTMLAnchorElement>("[data-bar-tafsir]")!.href =
    `/${document.documentElement.lang || "ar"}/quran/${s}#v${s}-${a}`;
  bar.hidden = false;
}

document.addEventListener("click", (e) => {
  const el = e.target as Element | null;
  const v = el?.closest<HTMLButtonElement>("[data-view-switch] [data-view]");
  if (v) {
    const mode = v.dataset.view === "ayahs" ? "ayahs" : "mushaf";
    try {
      localStorage.setItem(VIEW_KEY, mode);
    } catch {
      // for this visit only
    }
    show(mode);
    return;
  }
  const share = el?.closest<HTMLElement>("[data-bar-share]");
  if (share?.dataset.key) {
    void shareAyah(share.dataset.key);
    return;
  }
  const w = el?.closest<HTMLElement>(".mushaf .mw");
  if (w) return select(w);
  if (el?.closest("[data-bar-close]")) closeBar();
});

function closeBar() {
  document.querySelector<HTMLElement>("[data-mushaf-bar]")!.hidden = true;
  document.querySelectorAll(".mw.is-selected").forEach((x) => x.classList.remove("is-selected"));
}

/**
 * «Tafsir» of the selected ayah: the ayah list is on this same page, hidden behind the mushaf, so it is
 * shown at that ayah (for this visit; the chosen view stays as it is). Listens before the page switcher,
 * which would otherwise follow the link to a page that opens on the mushaf again.
 */
document.addEventListener(
  "click",
  (e) => {
    const link = (e.target as Element | null)?.closest<HTMLAnchorElement>("[data-bar-tafsir]");
    const ayah = link && document.getElementById(link.hash.slice(1));
    if (!ayah) return;
    e.preventDefault();
    closeBar();
    show("ayahs");
    ayah.scrollIntoView({ block: "start" });
  },
  true,
);

/**
 * Shows the mushaf view (for this visit; the chosen view stays as it is) at the page of an ayah,
 * with the ayah in the middle of the screen. Used by the player: tapping the ayah being recited.
 */
async function openAt(surah: number, ayah: number): Promise<boolean> {
  const box = mushafBoxOf(surah, ayah);
  if (!box) return false;
  show("mushaf");
  void render(box);
  const sel = `.mw[data-key="${surah}:${ayah}"]`;
  for (let i = 0; i < 50 && !box.querySelector(sel); i++) await new Promise((r) => setTimeout(r, 100));
  const target = box.querySelector<HTMLElement>(sel) ?? box;
  target.scrollIntoView({ block: "center" });
  // Pages above it are drawn as they come near the screen and change height: keep the ayah in
  // place for a moment, unless the reader scrolls.
  let touched = false;
  const stop = () => (touched = true);
  addEventListener("wheel", stop, { once: true, passive: true });
  addEventListener("touchstart", stop, { once: true, passive: true });
  for (let i = 0; i < 12 && !touched; i++) {
    await new Promise((r) => setTimeout(r, 250));
    const r = target.getBoundingClientRect();
    if (!touched && (r.top < innerHeight * 0.2 || r.bottom > innerHeight * 0.75))
      target.scrollIntoView({ block: "center" });
  }
  removeEventListener("wheel", stop);
  removeEventListener("touchstart", stop);
  // The ayah being recited lights up and the page keeps following it.
  window.dispatchEvent(new CustomEvent("kunuz:follow-now", { detail: { scroll: false } }));
  return true;
}

window.addEventListener(OPEN_MUSHAF, (e) => {
  const d = (e as CustomEvent<{ surah: number; ayah: number }>).detail;
  void openAt(d.surah, d.ayah);
});

document.addEventListener("astro:page-load", () => {
  if (!document.querySelector("[data-mushaf-wrap]")) return;
  // ?at=surah:ayah (from the player) opens the mushaf at that ayah.
  const at = /^(\d{1,3}):(\d{1,3})$/.exec(new URLSearchParams(location.search).get("at") ?? "");
  if (at) {
    const url = new URL(location.href);
    url.searchParams.delete("at");
    history.replaceState(history.state, "", url);
    void openAt(Number(at[1]), Number(at[2])).then((ok) => ok || show(view()));
  } else show(view());
});

/** The ayah in the page's own glyphs (or its text while the page font loads), to share. */
async function shareAyah(key: string) {
  const spans = [...document.querySelectorAll<HTMLElement>(`.mushaf .mw[data-key="${key}"]`)];
  const words = spans.map((s) => ({ text: s.textContent ?? "", font: getComputedStyle(s).fontFamily }));
  const [s, a] = key.split(":").map(Number) as [number, number];
  const plain = await fetch(`/data/surah/${s}.json`)
    .then((r) => r.json() as Promise<{ a: number; t: string }[]>)
    .then((d) => d.find((x) => x.a === a)?.t.trim() ?? "")
    .catch(() => "");
  void openShare({ key, words, ref: await refOf(key), plain });
}
