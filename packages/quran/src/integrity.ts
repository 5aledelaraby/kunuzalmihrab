import type { Ayah, Surah, Translation } from "./schema";

/**
 * Structural constants of the Hafs 'an 'Asim Kufan count used by the imported edition.
 * These are well-established totals used only to detect a broken import; all
 * per-surah numbers are taken from the source data itself.
 */
export const QURAN_TOTALS = { surahs: 114, ayahs: 6236, juz: 30, hizb: 60, rub: 240, pages: 604 } as const;

export interface IntegrityIssue {
  code: string;
  message: string;
  ref?: string;
}

const ARABIC_LETTER = /[ء-يٱ]/;
const LATIN_LETTER = /[A-Za-z]/;

function checkMonotonic(
  ayahs: readonly Ayah[],
  field: "juz" | "hizb" | "rub" | "page" | "manzil",
  max: number,
  issues: IntegrityIssue[],
) {
  let prev = 0;
  const seen = new Set<number>();
  for (const a of ayahs) {
    const v = a[field];
    if (v < prev || v > prev + 1)
      issues.push({ code: `${field}.order`, message: `${field} jumps from ${prev} to ${v}`, ref: a.key });
    prev = v;
    seen.add(v);
  }
  if (seen.size !== max)
    issues.push({ code: `${field}.count`, message: `expected ${max} ${field} values, found ${seen.size}` });
}

/** Mandatory integrity checks. A dataset with any issue must not be published. */
export function verifyQuranDataset(surahs: readonly Surah[], ayahs: readonly Ayah[]): IntegrityIssue[] {
  const issues: IntegrityIssue[] = [];

  if (surahs.length !== QURAN_TOTALS.surahs)
    issues.push({
      code: "surah.count",
      message: `expected ${QURAN_TOTALS.surahs} surahs, found ${surahs.length}`,
    });
  surahs.forEach((s, i) => {
    if (s.number !== i + 1)
      issues.push({ code: "surah.order", message: `surah at index ${i} is numbered ${s.number}` });
  });
  const orders = new Set(surahs.map((s) => s.revelationOrder));
  if (orders.size !== surahs.length)
    issues.push({ code: "surah.revelationOrder", message: "revelation order is not unique" });

  if (ayahs.length !== QURAN_TOTALS.ayahs)
    issues.push({
      code: "ayah.count",
      message: `expected ${QURAN_TOTALS.ayahs} verses, found ${ayahs.length}`,
    });
  const declared = surahs.reduce((n, s) => n + s.versesCount, 0);
  if (declared !== ayahs.length)
    issues.push({
      code: "ayah.declared",
      message: `surah metadata declares ${declared} verses, dataset has ${ayahs.length}`,
    });

  const keys = new Set<string>();
  let expectSurah = 1;
  let expectAyah = 1;
  for (const a of ayahs) {
    if (a.key !== `${a.surah}:${a.ayah}`)
      issues.push({ code: "ayah.key", message: `key does not match position`, ref: a.key });
    if (keys.has(a.key)) issues.push({ code: "ayah.duplicate", message: "duplicate verse", ref: a.key });
    keys.add(a.key);
    if (a.surah === expectSurah + 1 && a.ayah === 1) {
      const prevCount = surahs[expectSurah - 1]?.versesCount;
      if (prevCount !== expectAyah - 1)
        issues.push({
          code: "ayah.gap",
          message: `surah ${expectSurah} ended at ${expectAyah - 1}, metadata says ${prevCount}`,
        });
      expectSurah++;
      expectAyah = 1;
    }
    if (a.surah !== expectSurah || a.ayah !== expectAyah) {
      issues.push({ code: "ayah.sequence", message: `expected ${expectSurah}:${expectAyah}`, ref: a.key });
      expectSurah = a.surah;
      expectAyah = a.ayah;
    }
    expectAyah++;
    for (const [field, text] of [
      ["textUthmani", a.textUthmani],
      ["textSimple", a.textSimple],
    ] as const) {
      if (!ARABIC_LETTER.test(text))
        issues.push({ code: `${field}.empty`, message: "no Arabic letters", ref: a.key });
      if (LATIN_LETTER.test(text))
        issues.push({ code: `${field}.latin`, message: "contains Latin letters", ref: a.key });
      if (/[<>]/.test(text))
        issues.push({ code: `${field}.markup`, message: "contains markup characters", ref: a.key });
    }
  }

  checkMonotonic(ayahs, "juz", QURAN_TOTALS.juz, issues);
  checkMonotonic(ayahs, "hizb", QURAN_TOTALS.hizb, issues);
  checkMonotonic(ayahs, "rub", QURAN_TOTALS.rub, issues);
  checkMonotonic(ayahs, "page", QURAN_TOTALS.pages, issues);
  checkMonotonic(ayahs, "manzil", 7, issues);

  const sajdahs = ayahs.filter((a) => a.sajdah !== null).map((a) => a.sajdah as number);
  sajdahs.forEach((n, i) => {
    if (n !== i + 1) issues.push({ code: "sajdah.order", message: `sajdah #${i + 1} is numbered ${n}` });
  });

  for (const s of surahs) {
    const first = ayahs.find((a) => a.surah === s.number);
    const last = [...ayahs].reverse().find((a) => a.surah === s.number);
    if (first && last && (first.page !== s.pages[0] || last.page !== s.pages[1]))
      issues.push({
        code: "surah.pages",
        message: `pages ${s.pages.join("-")} do not match verses ${first.page}-${last.page}`,
        ref: String(s.number),
      });
  }
  return issues;
}

/** Every verse must have exactly one translation entry; no stray keys. */
export function verifyTranslation(translation: Translation, ayahs: readonly Ayah[]): IntegrityIssue[] {
  const issues: IntegrityIssue[] = [];
  const expected = new Set(ayahs.map((a) => a.key));
  for (const key of expected)
    if (!translation.verses[key])
      issues.push({ code: "translation.missing", message: "missing translation", ref: key });
  for (const key of Object.keys(translation.verses))
    if (!expected.has(key))
      issues.push({ code: "translation.stray", message: "translation for unknown verse", ref: key });
  for (const [key, text] of Object.entries(translation.verses))
    if (/<[^>]+>/.test(text))
      issues.push({ code: "translation.markup", message: "contains HTML markup", ref: key });
  return issues;
}
