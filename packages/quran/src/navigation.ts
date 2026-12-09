import type { Ayah, Surah } from "./schema";

export interface DivisionStart {
  /** Division number (juz 1..30, hizb 1..60, rub 1..240, page 1..604). */
  number: number;
  /** First verse in the division. */
  start: { surah: number; ayah: number };
  /** Last verse in the division. */
  end: { surah: number; ayah: number };
  verseCount: number;
}

type DivisionField = "juz" | "hizb" | "rub" | "page";

/** Build an index of a division from the dataset itself (no hard-coded boundaries). */
export function buildDivisionIndex(ayahs: readonly Ayah[], field: DivisionField): DivisionStart[] {
  const out: DivisionStart[] = [];
  for (const a of ayahs) {
    const n = a[field];
    const last = out[out.length - 1];
    if (!last || last.number !== n) {
      out.push({
        number: n,
        start: { surah: a.surah, ayah: a.ayah },
        end: { surah: a.surah, ayah: a.ayah },
        verseCount: 1,
      });
    } else {
      last.end = { surah: a.surah, ayah: a.ayah };
      last.verseCount++;
    }
  }
  return out;
}

export function ayahsWhere(ayahs: readonly Ayah[], field: DivisionField, n: number): Ayah[] {
  return ayahs.filter((a) => a[field] === n);
}

/** Group consecutive verses by surah — used to render page and juz views with surah headers. */
export function groupBySurah(ayahs: readonly Ayah[]): { surah: number; ayahs: Ayah[] }[] {
  const groups: { surah: number; ayahs: Ayah[] }[] = [];
  for (const a of ayahs) {
    const g = groups[groups.length - 1];
    if (g && g.surah === a.surah) g.ayahs.push(a);
    else groups.push({ surah: a.surah, ayahs: [a] });
  }
  return groups;
}

/** Positions inside a surah where a new juz, hizb or quarter begins (for in-text markers). */
export function divisionMarkers(
  surahAyahs: readonly Ayah[],
  previous?: Ayah,
): Map<string, { juz?: number; hizb?: number; rub?: number }> {
  const marks = new Map<string, { juz?: number; hizb?: number; rub?: number }>();
  let prev = previous;
  for (const a of surahAyahs) {
    const m: { juz?: number; hizb?: number; rub?: number } = {};
    if (!prev || prev.juz !== a.juz) m.juz = a.juz;
    if (!prev || prev.hizb !== a.hizb) m.hizb = a.hizb;
    if (!prev || prev.rub !== a.rub) m.rub = a.rub;
    if (Object.keys(m).length > 0) marks.set(a.key, m);
    prev = a;
  }
  return marks;
}

export const verseCountsOf = (surahs: readonly Surah[]) =>
  [...surahs].sort((a, b) => a.number - b.number).map((s) => s.versesCount);
