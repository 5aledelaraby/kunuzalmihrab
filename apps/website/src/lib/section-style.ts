/**
 * Each section's own icon and picture, used wherever the section is listed (the mobile «More» sheet, the
 * header menu, the lists of sections). The colour is one for all of them, the site's emerald (--c in
 * styles/global.css): owner choice 2026-12-26.
 */
export type SectionIcon =
  | "book"
  | "headphones"
  | "mic"
  | "radio"
  | "listView"
  | "share"
  | "grid"
  | "heart"
  | "sparkle"
  | "bookmark"
  | "beads"
  | "scroll"
  | "globe"
  | "search"
  | "library"
  | "home"
  | "pageView"
  | "compass"
  | "clock"
  | "homeV"
  | "quran"
  | "mushaf"
  | "brain"
  | "micVintage"
  | "mosque"
  | "khatma"
  | "film"
  | "tags"
  | "handHeart"
  | "quiz"
  | "scrollText"
  | "bookshelf"
  | "libraryBooks"
  | "message"
  | "school";

/**
 * img: the section's coloured picture, used where sections are listed as tiles; the line icon stays
 * for small places. "s/…" = the site's own 3D section icon pack in public/icons/s (owner's pack
 * «Kunuz Al Mihrab 3D Icon Pack», added 2026-12-24, its green turned to the
 * site's emerald on 2026-12-26, 160 px WebP; made by tools/blender in the branch tools/blender-icons); "k/…" = the site's
 * earlier 3D pictures in public/icons/k (made for the site with Canva's image generator, owned by
 * the site); other names = public/icons/c (Microsoft Fluent Emoji 3D, MIT licence).
 */
export const SECTION_STYLE: Record<string, { icon: SectionIcon; img: string }> = {
  "": { icon: "homeV", img: "s/home" },
  "/quran": { icon: "quran", img: "s/quran" },
  "/quran/page": { icon: "mushaf", img: "s/mushaf" },
  "/hifz": { icon: "brain", img: "s/memorisation" },
  "/reciters": { icon: "micVintage", img: "s/reciters" },
  "/radio": { icon: "radio", img: "s/quran-radio" },
  "/khatma": { icon: "khatma", img: "s/khatmah" },
  "/prayer": { icon: "mosque", img: "s/prayer-times" },
  "/qibla": { icon: "compass", img: "s/qibla" },
  "/hijri": { icon: "clock", img: "s/hijri" },
  "/media": { icon: "film", img: "s/verse-video" },
  "/topics": { icon: "tags", img: "s/quran-topics" },
  "/duas": { icon: "handHeart", img: "s/rabbana" },
  "/tajweed": { icon: "school", img: "s/tajweed-lessons" },
  "/games": { icon: "quiz", img: "s/memorisation-test" },
  "/bookmarks": { icon: "bookmark", img: "s/saved-verses" },
  "/adhkar": { icon: "beads", img: "s/adhkar" },
  "/hadith": { icon: "scrollText", img: "s/hadith" },
  "/asmaa": { icon: "sparkle", img: "s/names-of-allah" },
  "/explore": { icon: "globe", img: "s/explore" },
  "/search": { icon: "search", img: "s/search" },
  "/books": { icon: "libraryBooks", img: "s/books" },
  "/encyclopedia": { icon: "bookshelf", img: "s/encyclopedia" },
  "/library": { icon: "libraryBooks", img: "s/my-library" },
  "/contact": { icon: "message", img: "s/contact" },
  "/stories": { icon: "book", img: "s/quran-stories" },
  "/quran/fahras": { icon: "listView", img: "s/surah-index" },
  "/quran/juz": { icon: "pageView", img: "s/juz" },
  "/quran/hizb": { icon: "pageView", img: "s/hizb" },
  "/quran/sajdah": { icon: "sparkle", img: "s/sajdah" },
  "/tajweed/practice": { icon: "sparkle", img: "s/tajweed-practice" },
  "/tajweed/check": { icon: "quiz", img: "s/tajweed-quiz" },
  "/guides": { icon: "scrollText", img: "s/guides-articles" },
  "/sources": { icon: "library", img: "s/sources" },
  "/install": { icon: "share", img: "s/install-app" },
};

/** The style of a path such as "/ar/radio" or "/radio/x" (the longest matching section). */
export function sectionStyle(path: string) {
  const p = path.replace(/^\/[a-z]{2}(?=\/|$)/, "").replace(/\/$/, "");
  let best = "";
  for (const k of Object.keys(SECTION_STYLE))
    if ((p === k || p.startsWith(`${k}/`)) && k.length >= best.length) best = k;
  return SECTION_STYLE[best]!;
}
