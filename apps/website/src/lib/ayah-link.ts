/**
 * The address of an ayah in the page's own language: its own page in Arabic (the only language with
 * a page for every ayah), its place in the surah's page in every other language.
 */
export function ayahPath(surah: number | string, ayah: number | string): string {
  const lang = document.documentElement.lang || "ar";
  return lang === "ar" ? `/ar/quran/${surah}/${ayah}` : `/${lang}/quran/${surah}#v${surah}-${ayah}`;
}
