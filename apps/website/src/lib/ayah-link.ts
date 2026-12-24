/**
 * The address of an ayah in the page's own language: its own page in Arabic (the only language with
 * a page for every ayah), its place in the surah's page in every other language.
 */
export function ayahPath(surah: number | string, ayah: number | string): string {
  const lang = document.documentElement.lang || "ar";
  return lang === "ar" ? `/ar/quran/${surah}/${ayah}` : `/${lang}/quran/${surah}#v${surah}-${ayah}`;
}

/**
 * The language of a page that is made in Arabic and English only (the mushaf's pages, a reciter's
 * page): the other languages link straight to the English one. For browser code, which cannot load
 * lib/site.ts; pages use its sectionHref.
 */
export const fullLocale = (locale: string) => (locale === "ar" ? "ar" : "en");
