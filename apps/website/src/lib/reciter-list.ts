/**
 * The reciters as the site lists them everywhere: those followed word by word first, then those
 * followed ayah by ayah, then the others. Used by the surah page, the player, the recitation page and
 * the video maker.
 */
import type { ListGroup, ListItem } from "../scripts/search-list";
import { loadCatalog, type CatalogRecitation } from "./catalog";
import { listIndex } from "./list-search";
import { ui } from "./ui-text";

let withTiming: Promise<Set<number>> | null = null;

function timingIds(): Promise<Set<number>> {
  withTiming ??= fetch("/audio-timing/reads.json")
    .then((r) => (r.ok ? (r.json() as Promise<{ recitations: number[] }>) : { recitations: [] }))
    .then((b) => new Set(b.recitations))
    .catch(() => {
      withTiming = null; // allow a later retry
      return new Set<number>();
    });
  return withTiming;
}

/** Quran.com, word by word. */
const words = (r: CatalogRecitation) => r.id >= 900_000;

export const reciterWords = () => ({
  list: ui("audio.reciter"),
  search: ui("reciters.filter"),
  none: ui("reciters.noMatch"),
  count: ui("reciters.count"),
});

/** The groups of the recitations that `keep` accepts, in the page's language. */
export async function reciterGroups(keep: (r: CatalogRecitation) => boolean): Promise<ListGroup[]> {
  const [catalog, timed] = await Promise.all([loadCatalog(), timingIds()]);
  const ar = (document.documentElement.lang || "ar") === "ar";
  const item = (r: CatalogRecitation): ListItem => ({
    value: String(r.id),
    title: ar ? r.reciterAr : (r.reciterEn ?? r.reciterAr),
    detail: ar ? r.nameAr : (r.nameEn ?? r.nameAr),
    titleLang: !ar && r.reciterEn === null ? "ar" : undefined,
    detailLang: !ar && r.nameEn === null ? "ar" : undefined,
    index: listIndex([r.reciterAr, r.reciterEn], [r.nameAr, r.nameEn, r.riwayahAr, r.riwayahEn]),
    countAs: String(r.reciterId),
  });
  const all = catalog.recitations.filter(keep);
  const group = (label: string, recs: CatalogRecitation[]): ListGroup => ({
    label,
    items: recs.map(item).sort((a, b) => a.title.localeCompare(b.title, ar ? "ar" : "en")),
  });
  return [
    group(ui("audio.wordByWord"), all.filter(words)),
    group(
      ui("audio.followAlong"),
      all.filter((r) => timed.has(r.id) && !words(r)),
    ),
    group(
      ui("audio.otherRecitations"),
      all.filter((r) => !timed.has(r.id) && !words(r)),
    ),
  ].filter((g) => g.items.length > 0);
}
