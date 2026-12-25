import { ayahs, muyassar } from "./data";

/**
 * «آية اليوم» (verse of the day): the ayah of each day of the year (1–366).
 * They are chosen evenly across the Quran from complete, mid-length ayahs that have al-Muyassar
 * tafsir, so every day of the year shows a different ayah.
 */
const candidates = ayahs.filter((a) => {
  const len = a.textSimple.length;
  return len >= 70 && len <= 260 && !!muyassar?.verses[a.key];
});

// A fixed spread over the candidates (7919 is prime, so the 366 picks do not repeat).
export const ayahOfDay = (n: number) => candidates[((n - 1) * 7919) % candidates.length]!;

/** The text of today's ayah and of the days around it: today's is on the page itself for a visitor who comes soon
 *  after it was published, and is asked for otherwise. */
export function ayahsNear(date: Date, days = 12): Record<number, string> {
  const day = Math.floor((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 0)) / 86_400_000);
  const near = Array.from({ length: days }, (_, i) => ((day - 2 + i + 366) % 366) + 1);
  return Object.fromEntries(near.map((n) => [n, ayahOfDay(n).textUthmani]));
}
