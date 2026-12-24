import type { Locale } from "@mihrab/i18n";
import { SURAH_NAMES } from "./surah-names";

/** A surah's name as the language writes it: Arabic, its own list, or the Latin names of the dataset. */
export function surahName(
  s: { number: number; nameArabic: string; nameSimple: string },
  locale: Locale,
): string {
  if (locale === "ar") return s.nameArabic;
  return SURAH_NAMES[locale]?.[s.number - 1] ?? s.nameSimple;
}
