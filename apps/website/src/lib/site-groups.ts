/**
 * The site's sections in four groups (owner request 2026-12-18: the new sections laid out more
 * clearly): the Quran, learning and memorizing, the Sunnah and daily worship, and the reader's own
 * tools. Used by the home page tiles, the phone «More» sheet and the header menu.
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
      { href: "/reciters", label: "nav.reciters" },
      { href: "/radio", label: "nav.radio" },
      { href: "/khatma", label: "nav.khatma" },
      { href: "/topics", label: "nav.topics" },
      { href: "/duas", label: "nav.duas" },
      { href: "/media", label: "nav.media" },
    ],
  },
  {
    title: "group.learn",
    items: [
      { href: "/hifz", label: "nav.hifz" },
      { href: "/tajweed", label: "nav.tajweed" },
      { href: "/games", label: "nav.game" },
    ],
  },
  {
    title: "group.sunnah",
    items: [
      { href: "/hadith", label: "nav.hadith" },
      { href: "/adhkar", label: "nav.adhkar" },
      { href: "/prayer", label: "nav.prayer" },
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
    ],
  },
];
