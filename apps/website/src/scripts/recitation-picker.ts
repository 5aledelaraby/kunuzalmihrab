/**
 * Reciter picker on surah pages. Lists the recitations that contain this surah, those with ayah
 * follow-along first; the choice is remembered (the player and the download buttons use it).
 * Changing it while something plays switches the voice and continues from the same ayah (the
 * player listens for RECITATION_EVENT); a choice made in the player updates this list too.
 */
import { loadCatalog, type CatalogRecitation } from "../lib/catalog";
import { KEYS, read, write } from "../lib/storage";

export const RECITATION_EVENT = "kunuz:recitation";
let withTiming: Promise<Set<number>> | null = null;

function timingIds(): Promise<Set<number>> {
  withTiming ??= fetch("/audio-timing/reads.json")
    .then((r) => (r.ok ? (r.json() as Promise<{ recitations: number[] }>) : { recitations: [] }))
    .then((b) => new Set(b.recitations))
    .catch(() => new Set<number>());
  return withTiming;
}

function option(r: CatalogRecitation, ar: boolean, selected: number): HTMLOptionElement {
  const o = document.createElement("option");
  o.value = String(r.id);
  const reciter = ar ? r.reciterAr : (r.reciterEn ?? r.reciterAr);
  const style = ar ? r.nameAr : (r.nameEn ?? r.nameAr);
  o.textContent = `${reciter} — ${style}`;
  o.selected = r.id === selected;
  return o;
}

async function init() {
  const box = document.querySelector<HTMLElement>("[data-recitation-picker]");
  const select = box?.querySelector("select");
  if (!box || !select) return;
  const surah = Number(box.dataset.surah);
  const fallback = Number(box.dataset.defaultRecitation);
  const ar = select.dataset.locale === "ar";
  let catalog;
  try {
    catalog = await loadCatalog();
  } catch {
    return;
  }
  const recs = catalog.recitations.filter((r) => r.surahs.includes(surah));
  const timed = await timingIds();
  const chosen = read<number | null>(KEYS.recitation, null);
  const selected = recs.some((r) => r.id === chosen) ? (chosen as number) : fallback;
  const name = (r: CatalogRecitation) => (ar ? r.reciterAr : (r.reciterEn ?? r.reciterAr));
  const sorted = [...recs].sort((a, b) => name(a).localeCompare(name(b), ar ? "ar" : "en"));
  select.replaceChildren();
  const words = (r: CatalogRecitation) => r.id >= 900_000; // Quran.com, word by word
  for (const [label, items] of [
    [select.dataset.labelWords ?? "", sorted.filter(words)],
    [select.dataset.labelFollow ?? "", sorted.filter((r) => timed.has(r.id) && !words(r))],
    [select.dataset.labelOther ?? "", sorted.filter((r) => !timed.has(r.id))],
  ] as const) {
    if (items.length === 0) continue;
    const group = document.createElement("optgroup");
    group.label = label;
    for (const r of items) group.append(option(r, ar, selected));
    select.append(group);
  }
  box.hidden = false;
  select.onchange = () => {
    const id = Number(select.value);
    write(KEYS.recitation, id);
    window.dispatchEvent(new CustomEvent(RECITATION_EVENT, { detail: id }));
  };
}

document.addEventListener("astro:page-load", () => void init());
window.addEventListener(RECITATION_EVENT, (e) => {
  const select = document.querySelector<HTMLSelectElement>("[data-recitation-picker] select");
  const id = String((e as CustomEvent<number>).detail);
  if (select && select.value !== id && [...select.options].some((o) => o.value === id)) select.value = id;
});
