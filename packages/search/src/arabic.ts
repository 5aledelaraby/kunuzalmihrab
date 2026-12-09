/**
 * Arabic text normalization FOR SEARCH ONLY.
 * Stored and displayed text is never passed through these functions (brief §4.1, §7):
 * they produce a separate, lossy index form so that people can search with or without
 * tashkeel and with common spelling variants.
 */

/** Harakat, tanween, shadda, sukun, Quranic small high/low signs and annotation marks. */
const TASHKEEL = /[ؐ-ًؚ-ٰٟۖ-ۜ۟-۪ۨ-ۭ࣓-ࣿ]/g;
const TATWEEL = /ـ/g;
/** Tatweel carrying a dagger alef is an alef in Uthmani spelling (e.g. ٱلْكِتَـٰبُ → الكتاب). */
const TATWEEL_DAGGER_ALEF = /ـٰ/g;
const ALEF_VARIANTS = /[آأإٱٲٳ]/g; // آ أ إ ٱ ...
const ARABIC_INDIC = /[٠-٩]/g;
const EXT_ARABIC_INDIC = /[۰-۹]/g;
/** Quranic pause/sajdah/hizb symbols and Arabic punctuation become spaces. */
const SYMBOLS = /[۝۞۩،؛؟٪-٭۔«»"'“”‘’.,;:!?()[\]{}\-_/\\|*+=<>~`^%$#@&]/g;

export interface NormalizeOptions {
  /** ة → ه (default true). */
  taMarbuta?: boolean;
  /** ى → ي (default true). */
  alefMaqsura?: boolean;
  /** ؤ → و, ئ → ي (default true). */
  hamzaCarriers?: boolean;
}

export function stripTashkeel(text: string): string {
  return text.replace(TASHKEEL, "");
}

export function normalizeArabic(text: string, opts: NormalizeOptions = {}): string {
  const { taMarbuta = true, alefMaqsura = true, hamzaCarriers = true } = opts;
  let s = text.normalize("NFC").replace(TATWEEL_DAGGER_ALEF, "ا");
  s = s.replace(TASHKEEL, "").replace(TATWEEL, "").replace(ALEF_VARIANTS, "ا");
  if (alefMaqsura) s = s.replace(/ى/g, "ي");
  if (taMarbuta) s = s.replace(/ة/g, "ه");
  if (hamzaCarriers) s = s.replace(/ؤ/g, "و").replace(/ئ/g, "ي");
  s = s
    .replace(ARABIC_INDIC, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(EXT_ARABIC_INDIC, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(SYMBOLS, " ")
    .toLowerCase();
  return s.replace(/\s+/g, " ").trim();
}

/** Split normalized text into search tokens. */
export function tokenize(text: string): string[] {
  const n = normalizeArabic(text);
  return n.length === 0 ? [] : n.split(" ");
}

export const hasArabic = (text: string) => /[؀-ۿ]/.test(text);
