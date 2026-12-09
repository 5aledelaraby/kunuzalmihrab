import { normalizeArabic } from "./arabic";

/**
 * Name normalization for suggestions: Arabic via normalizeArabic; Latin transliterations
 * lose diacritics, apostrophes and hyphens ("Al-Fātiḥah" → "alfatihah", "Ya-Sin" → "yasin").
 */
export function normalizeName(name: string): string {
  const ar = normalizeArabic(name);
  return ar
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’ʿʾ`\-_.\s]+/g, "")
    .toLowerCase();
}

/** Character trigrams of a normalized string (padded so short names still match). */
export function trigrams(s: string): string[] {
  const t = ` ${s} `;
  const out = new Set<string>();
  for (let i = 0; i + 3 <= t.length; i++) out.add(t.slice(i, i + 3));
  return [...out];
}

/** Dice similarity of trigram sets, 0..1 — tolerant of typos and missing letters. */
export function similarity(a: string, b: string): number {
  const ta = new Set(trigrams(a));
  const tb = new Set(trigrams(b));
  if (ta.size === 0 || tb.size === 0) return 0;
  let common = 0;
  for (const g of ta) if (tb.has(g)) common++;
  return (2 * common) / (ta.size + tb.size);
}

/** FTS5 trigram query: OR of the query's inner trigrams (each quoted). Null when too short. */
export function trigramQuery(normalized: string, max = 30): string | null {
  const grams: string[] = [];
  for (let i = 0; i + 3 <= normalized.length; i++) grams.push(normalized.slice(i, i + 3));
  const unique = [...new Set(grams)].slice(0, max).map((g) => `"${g.replace(/"/g, "")}"`);
  return unique.length ? unique.join(" OR ") : null;
}
