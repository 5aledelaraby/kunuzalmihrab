import type { MessageKey } from "./ar";

/**
 * Words that appear only on pages made in Arabic and English (reciter pages, the library, the
 * encyclopedia, the sources page) or nowhere on the public site. The other languages may leave them
 * out, and English is used.
 */
export const AR_EN_ONLY = [
  "home.tools",
  "footer.whatsapp",
  "lang.switch",
  "theme.toggle",
  "home.quickQuran",
  "home.quickJuz",
  "home.quickPage",
  "status.live",
  "status.in_progress",
  "status.planned",
  "quran.rub",
  "quran.ayahCount",
  "mushaf.ayahs",
  "reciters.recitations",
  "reciters.surahsAvailable",
  "reciters.playAll",
  "reciters.favorite",
  "reciters.unfavorite",
  "reciters.noBio",
  "player.idle",
  "player.more",
  "player.less",
  "library.bookmarks",
  "library.history",
  "library.favoriteReciters",
  "library.recent",
  "library.empty",
  "library.localNote",
  "encyclopedia.title",
  "encyclopedia.intro",
  "encyclopedia.introPublic",
  "sources.title",
  "sources.intro",
  "sources.introPublic",
  "sources.provider",
  "sources.retrieved",
  "sources.license",
  "sources.license.verified",
  "sources.license.pending",
  "sources.license.restricted",
  "sources.license.unknown",
  "sources.pendingBanner",
  "quran.unavailable",
  "quran.goToPage",
  "quran.go",
  "quran.byJuz",
  "quran.hizbQuarters",
  "reciters.setDefault",
  "reciters.setDefaultDone",
  "reciters.unavailable",
  "sources.crossChecks",
  "sources.reviewItems",
  "sources.dataset",
  "sources.note",
  "sources.passed",
  "sources.failed",
  "sources.needs_review",
  "footer.dedication",
] as const satisfies readonly MessageKey[];

/**
 * What a language file has to hold: every other word. Leaving one out is a type error, so a new word
 * can no longer slip into 17 languages as English without anyone noticing.
 */
export type Translated = Record<Exclude<MessageKey, (typeof AR_EN_ONLY)[number]>, string> &
  Partial<Record<MessageKey, string>>;
