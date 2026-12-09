/**
 * Locale registry. Arabic is the default and the layout baseline (RTL-native).
 * Adding a language: add it to LOCALES, LOCALE_INFO and messages/<code>.ts.
 * PLANNED_LOCALES documents what the architecture is prepared for; they are not
 * served until their messages exist and have been reviewed.
 */
export const LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ar";

export const PLANNED_LOCALES = ["id", "ur", "tr", "fr", "es", "ms", "bn"] as const;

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
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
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
