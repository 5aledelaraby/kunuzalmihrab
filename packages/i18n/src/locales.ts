/**
 * Locale registry. Arabic is the default and the layout baseline (RTL-native).
 * Adding a language: add it to LOCALES, LOCALE_INFO and messages/<code>.ts.
 * PLANNED_LOCALES documents what the architecture is prepared for; they are not
 * served until their messages exist and have been reviewed.
 */
export const LOCALES = [
  "ar",
  "en",
  "fr",
  "es",
  "id",
  "tr",
  "ur",
  "bn",
  "fa",
  "ms",
  "ru",
  "zh",
  "pt",
  "it",
  "nl",
  "sq",
  "th",
  "sw",
  "vi",
] as const;

/** Languages that have every page (mushaf pages, juz, hizb, reciter pages…). The others have the
 *  main pages; links to the rest go to the English version. */
export const FULL_LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ar";

export type TextDirection = "rtl" | "ltr";

export interface LocaleInfo {
  code: Locale;
  /** Name of the language in itself. */
  nativeName: string;
  dir: TextDirection;
  /** BCP-47 tag used for Intl formatting. */
  intl: string;
  /** Open Graph locale. */
  ogLocale: string;
}

export const LOCALE_INFO: Record<Locale, LocaleInfo> = {
  ar: { code: "ar", nativeName: "العربية", dir: "rtl", intl: "ar-EG-u-nu-arab", ogLocale: "ar_EG" },
  en: { code: "en", nativeName: "English", dir: "ltr", intl: "en", ogLocale: "en_US" },
  fr: { code: "fr", nativeName: "Français", dir: "ltr", intl: "fr", ogLocale: "fr_FR" },
  es: { code: "es", nativeName: "Español", dir: "ltr", intl: "es", ogLocale: "es_ES" },
  id: { code: "id", nativeName: "Indonesia", dir: "ltr", intl: "id", ogLocale: "id_ID" },
  tr: { code: "tr", nativeName: "Türkçe", dir: "ltr", intl: "tr", ogLocale: "tr_TR" },
  ur: { code: "ur", nativeName: "اردو", dir: "rtl", intl: "ur", ogLocale: "ur_PK" },
  bn: { code: "bn", nativeName: "বাংলা", dir: "ltr", intl: "bn", ogLocale: "bn_BD" },
  fa: { code: "fa", nativeName: "فارسی", dir: "rtl", intl: "fa", ogLocale: "fa_IR" },
  ms: { code: "ms", nativeName: "Melayu", dir: "ltr", intl: "ms", ogLocale: "ms_MY" },
  ru: { code: "ru", nativeName: "Русский", dir: "ltr", intl: "ru", ogLocale: "ru_RU" },
  zh: { code: "zh", nativeName: "简体中文", dir: "ltr", intl: "zh-CN", ogLocale: "zh_CN" },
  pt: { code: "pt", nativeName: "Português", dir: "ltr", intl: "pt", ogLocale: "pt_BR" },
  it: { code: "it", nativeName: "Italiano", dir: "ltr", intl: "it", ogLocale: "it_IT" },
  nl: { code: "nl", nativeName: "Nederlands", dir: "ltr", intl: "nl", ogLocale: "nl_NL" },
  sq: { code: "sq", nativeName: "Shqip", dir: "ltr", intl: "sq", ogLocale: "sq_AL" },
  th: { code: "th", nativeName: "ภาษาไทย", dir: "ltr", intl: "th", ogLocale: "th_TH" },
  sw: { code: "sw", nativeName: "Kiswahili", dir: "ltr", intl: "sw", ogLocale: "sw_KE" },
  vi: { code: "vi", nativeName: "Tiếng Việt", dir: "ltr", intl: "vi", ogLocale: "vi_VN" },
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

export function isFullLocale(locale: Locale): boolean {
  return (FULL_LOCALES as readonly string[]).includes(locale);
}

export function dirOf(locale: Locale): TextDirection {
  return LOCALE_INFO[locale].dir;
}

export function otherLocales(locale: Locale): Locale[] {
  return LOCALES.filter((l) => l !== locale);
}

const formatters = new Map<Locale, Intl.NumberFormat>();

/** Formats an integer for display (Arabic-Indic digits for Arabic). No grouping, so verse numbers stay intact. */
export function formatNumber(locale: Locale, value: number): string {
  let f = formatters.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(LOCALE_INFO[locale].intl, { useGrouping: false, maximumFractionDigits: 0 });
    formatters.set(locale, f);
  }
  return f.format(value);
}

/** Formats seconds as m:ss or h:mm:ss using Latin digits (audio UIs are direction-neutral). */
export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0:00";
  const t = Math.floor(totalSeconds);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
