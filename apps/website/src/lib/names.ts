import type { Locale } from "@mihrab/i18n";

/** Languages written in Arabic script read the surah names in Arabic; the others in Latin letters. */
const ARABIC_NAMES = new Set<Locale>(["ar", "ur", "fa"]);

export function surahName(s: { nameArabic: string; nameSimple: string }, locale: Locale): string {
  return ARABIC_NAMES.has(locale) ? s.nameArabic : s.nameSimple;
}
