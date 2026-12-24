import { formatNumber, t, type Locale } from "@mihrab/i18n";

const AR = new Intl.PluralRules("ar");

/**
 * A number of ayahs with the noun in the right form: in Arabic the noun follows the number
 * («٧ آيات»، «١١٠ آيات»، «٢٨٦ آية»، «٢٠٠ آية») and says one and two by itself («آية واحدة»، «آيتان»);
 * other languages use their plural word.
 */
export function ayahCount(locale: Locale, n: number): string {
  const num = formatNumber(locale, n);
  if (locale !== "ar") return `${num} ${t(locale, "quran.ayahs")}`;
  const form = AR.select(n);
  if (form === "one") return "آية واحدة";
  if (form === "two") return "آيتان";
  return `${num} ${form === "few" ? "آيات" : "آية"}`;
}

/** The Arabic word for ayahs that goes after the number n («آية»، «آيتان» or «آيات»). */
export function ayahWord(n: number): string {
  const form = AR.select(n);
  return form === "two" ? "آيتان" : form === "few" ? "آيات" : "آية";
}
