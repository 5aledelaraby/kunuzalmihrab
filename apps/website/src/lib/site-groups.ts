/**
 * The site's sections in four groups (owner request 2026-12-18: the new sections laid out more
 * clearly): the Quran, learning and memorizing, the Sunnah and daily worship, and the reader's own
 * tools. Used by the tiles of /explore, the phone «More» sheet and the header menu.
 */
import type { t } from "@mihrab/i18n";

type Key = Parameters<typeof t>[1];
export interface SiteGroup {
  title: Key;
  items: { href: string; label: Key }[];
}

export const SITE_GROUPS: SiteGroup[] = [
  {
    title: "group.quran",
    items: [
      { href: "/quran", label: "nav.quran" },
      { href: "/quran/page/1", label: "mushaf.mushaf" },
      { href: "/stories", label: "nav.stories" },
      { href: "/reciters", label: "nav.reciters" },
      { href: "/radio", label: "nav.radio" },
      { href: "/khatma", label: "nav.khatma" },
      { href: "/topics", label: "nav.topics" },
      { href: "/quran/fahras", label: "nav.surahIndex" },
      { href: "/quran/juz", label: "nav.juz" },
      { href: "/quran/hizb/1", label: "nav.hizb" },
      { href: "/quran/sajdah", label: "nav.sajdah" },
      { href: "/duas", label: "nav.duas" },
      { href: "/media", label: "nav.media" },
    ],
  },
  {
    title: "group.learn",
    items: [
      { href: "/hifz", label: "nav.hifz" },
      { href: "/tajweed", label: "nav.tajweed" },
      { href: "/tajweed/practice", label: "nav.tajweedPractice" },
      { href: "/tajweed/check", label: "nav.tajweedCheck" },
      { href: "/games", label: "nav.game" },
    ],
  },
  {
    title: "group.sunnah",
    items: [
      { href: "/hadith", label: "nav.hadith" },
      { href: "/books", label: "nav.books" },
      { href: "/asmaa", label: "nav.asmaa" },
      { href: "/adhkar", label: "nav.adhkar" },
      { href: "/qibla", label: "nav.qibla" },
      { href: "/prayer", label: "nav.prayer" },
      { href: "/hijri", label: "nav.hijri" },
    ],
  },
  {
    title: "group.tools",
    items: [
      { href: "/bookmarks", label: "nav.bookmarks" },
      { href: "/search", label: "nav.search" },
      { href: "/explore", label: "nav.explore" },
      { href: "/encyclopedia", label: "nav.encyclopedia" },
      { href: "/library", label: "nav.library" },
      { href: "/guides", label: "nav.guides" },
      { href: "/sources", label: "nav.sources" },
      { href: "/install", label: "nav.install" },
    ],
  },
];
