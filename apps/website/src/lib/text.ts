/**
 * Arabic text helpers.
 * stripTashkeel: removes the harakat, tanween, shadda, sukun, the dagger alif and the Quranic
 * annotation marks, keeping the letters — used for tafsir text (owner request 2026-12-11: tafsir
 * without diacritics). The Quran text itself is never changed.
 */
const TASHKEEL = /[ؐ-ًؚ-ٰٟۖ-ۜ۟-۪ۨ-ۭ]/g;

export function stripTashkeel(s: string): string {
  return s.replace(TASHKEEL, "").replace(/ـ/g, "");
}
