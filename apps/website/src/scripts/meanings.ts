/**
 * "Meanings of the ayahs" picker (as on quran.com): which explanation shows under each ayah.
 * Arabic: al-Muyassar (built into the page), another tafsir from Quran Foundation (loaded per surah) or none.
 * English: the Saheeh International translation or none. Remembered on this device.
 */
import { htmlToBlocks, qget } from "../lib/qcom";
import { stripTashkeel } from "../lib/text";

const KEY = "kunuz:v1:meanings";
/** Arabic tafsirs from Quran Foundation, loaded per surah: option value → [resource id, label]. */
const TAFSIRS: Record<string, [number, string]> = {
  saadi: [91, "تفسير السعدي"],
  ibnkathir: [14, "تفسير ابن كثير"],
  tabari: [15, "تفسير الطبري"],
  qurtubi: [90, "تفسير القرطبي"],
  baghawi: [94, "تفسير البغوي"],
  wasit: [93, "التفسير الوسيط (طنطاوي)"],
  jalalayn: [926, "تفسير الجلالين"],
};
const LONG = 1200;

interface QTafsir {
  verse_key: string;
  text: string;
}

function saved(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** One tafsir for a whole surah (the service returns 50 ayahs a page). */
async function tafsir(resource: number, surah: number): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let page = 1; page < 20; page++) {
    const r = await qget<{ tafsirs: QTafsir[]; pagination?: { next_page: number | null } }>(
      `/tafsirs/${resource}/by_chapter/${surah}?per_page=50&page=${page}`,
    );
    for (const t of r.tafsirs)
      out.set(
        t.verse_key,
        htmlToBlocks(t.text)
          .map((b) => b.text)
          .join("\n"),
      );
    if (!r.pagination?.next_page) break;
  }
  return out;
}

/** Long explanations are folded, with a button to read all of it. */
function collapse(box: HTMLElement) {
  const tx = box.querySelector<HTMLElement>(".tx");
  let more = box.querySelector<HTMLButtonElement>(".tx-more");
  const long = (tx?.textContent?.length ?? 0) > LONG;
  box.classList.toggle("is-folded", long);
  if (!long) {
    more?.remove();
    return;
  }
  if (!more) {
    more = document.createElement("button");
    more.type = "button";
    more.className = "tx-more";
    more.textContent = "اقرأ التفسير كاملًا";
    more.onclick = () => {
      box.classList.remove("is-folded");
      more?.remove();
    };
    tx?.after(more);
  }
}

let run = 0;

async function apply(value: string) {
  const id = ++run;
  const list = document.querySelector<HTMLElement>("[data-verses]");
  if (!list) return;
  list.classList.toggle("no-meanings", value === "none");
  const boxes = [...list.querySelectorAll<HTMLElement>(".ayah-tafsir")];
  // Back to al-Muyassar (the text built into the page).
  for (const b of boxes) {
    const tx = b.querySelector<HTMLElement>(".tx");
    const by = b.querySelector<HTMLElement>(".by");
    if (tx?.dataset.orig !== undefined) tx.textContent = tx.dataset.orig;
    if (by?.dataset.orig !== undefined) by.textContent = by.dataset.orig;
    b.hidden = false;
    collapse(b);
  }
  const chosen = TAFSIRS[value];
  if (!chosen || boxes.length === 0) return;
  const surahs = [
    ...new Set(boxes.map((b) => Number(b.closest<HTMLElement>("[data-surah]")?.dataset.surah))),
  ];
  for (const s of surahs) {
    let texts: Map<string, string>;
    try {
      texts = await tafsir(chosen[0], s);
    } catch (err) {
      console.warn("[kunuz-al-mihrab] tafsir unavailable", err);
      return;
    }
    if (id !== run) return;
    for (const b of boxes) {
      const art = b.closest<HTMLElement>("[data-verse]");
      if (Number(art?.dataset.surah) !== s) continue;
      const tx = b.querySelector<HTMLElement>(".tx");
      const by = b.querySelector<HTMLElement>(".by");
      if (!tx || !by) continue;
      tx.dataset.orig ??= tx.textContent ?? "";
      by.dataset.orig ??= by.textContent ?? "";
      const text = texts.get(art?.dataset.verse ?? "") ?? "";
      // Some tafsirs explain ayahs together: the explanation sits under the first of them.
      b.hidden = text.trim() === "";
      tx.textContent = stripTashkeel(text);
      by.textContent = chosen[1];
      collapse(b);
    }
  }
}

function init() {
  const sel = document.querySelector<HTMLSelectElement>("[data-meanings]");
  if (!sel) return;
  const v = saved();
  if (v && [...sel.options].some((o) => o.value === v)) sel.value = v;
  sel.onchange = () => {
    try {
      localStorage.setItem(KEY, sel.value);
    } catch {
      // this visit only
    }
    void apply(sel.value);
  };
  if (sel.value !== sel.options[0]?.value) void apply(sel.value);
}

document.addEventListener("astro:page-load", init);
