/**
 * Each section's own colour and icon, used wherever the section is listed (home tiles, the
 * mobile «More» sheet, the header menu, the home sections), so the site is not one colour.
 * The colours are calm, mid-tone hues that read on both the light and the dark theme.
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
 * «Kunuz Al Mihrab 3D Icon Pack», added 2026-12-24, resized to 160 px WebP); "k/…" = the site's
 * earlier 3D pictures in public/icons/k (made for the site with Canva's image generator, owned by
 * the site); other names = public/icons/c (Microsoft Fluent Emoji 3D, MIT licence).
 */
export const SECTION_STYLE: Record<string, { icon: SectionIcon; c: string; img: string }> = {
  "": { icon: "homeV", c: "#1f7a5a", img: "k/home" },
  "/quran": { icon: "quran", c: "#1f7a5a", img: "s/quran" },
  "/quran/page": { icon: "mushaf", c: "#2b7d6e", img: "s/mushaf" },
  "/hifz": { icon: "brain", c: "#14808a", img: "s/memorisation" },
  "/reciters": { icon: "micVintage", c: "#2f6aa8", img: "s/reciters" },
  "/radio": { icon: "radio", c: "#b07a1f", img: "s/quran-radio" },
  "/khatma": { icon: "khatma", c: "#45559e", img: "s/khatmah" },
  "/prayer": { icon: "mosque", c: "#2f6aa8", img: "s/prayer-times" },
  "/qibla": { icon: "compass", c: "#45559e", img: "s/qibla" },
  "/hijri": { icon: "clock", c: "#7a4fb0", img: "spiral_calendar" },
  "/media": { icon: "film", c: "#9a3f6d", img: "s/verse-video" },
  "/topics": { icon: "tags", c: "#2b7d6e", img: "s/quran-topics" },
  "/duas": { icon: "handHeart", c: "#b0476b", img: "s/rabbana" },
  "/tajweed": { icon: "school", c: "#b0476b", img: "s/tajweed-lessons" },
  "/games": { icon: "quiz", c: "#c07a1a", img: "s/memorisation-test" },
  "/bookmarks": { icon: "bookmark", c: "#8a6a3a", img: "s/saved-verses" },
  "/adhkar": { icon: "beads", c: "#7a4fb0", img: "s/adhkar" },
  "/hadith": { icon: "scrollText", c: "#a8473f", img: "s/hadith" },
  "/asmaa": { icon: "sparkle", c: "#b26a12", img: "s/names-of-allah" },
  "/explore": { icon: "globe", c: "#3d6b9e", img: "s/explore" },
  "/search": { icon: "search", c: "#55606e", img: "s/search" },
  "/books": { icon: "libraryBooks", c: "#8a5a2b", img: "s/encyclopedia" },
  "/encyclopedia": { icon: "bookshelf", c: "#7b5a2e", img: "s/encyclopedia" },
  "/library": { icon: "libraryBooks", c: "#5b6abf", img: "s/my-library" },
  "/contact": { icon: "message", c: "#c2557a", img: "envelope" },
  "/stories": { icon: "book", c: "#7a4fb0", img: "s/quran-stories" },
  "/quran/fahras": { icon: "listView", c: "#2b7d6e", img: "s/surah-index" },
  "/quran/juz": { icon: "pageView", c: "#14808a", img: "s/juz" },
  "/quran/hizb": { icon: "pageView", c: "#2f6aa8", img: "s/hizb" },
  "/quran/sajdah": { icon: "sparkle", c: "#b07a1f", img: "s/sajdah" },
  "/tajweed/practice": { icon: "sparkle", c: "#b0476b", img: "s/tajweed-practice" },
  "/tajweed/check": { icon: "quiz", c: "#c07a1a", img: "s/tajweed-quiz" },
  "/guides": { icon: "scrollText", c: "#5b6abf", img: "s/guides-articles" },
  "/sources": { icon: "library", c: "#55606e", img: "s/sources" },
  "/install": { icon: "share", c: "#1f7a5a", img: "s/install-app" },
};

/** Colours for lists without their own section (taken in turn). */
export const PALETTE = [
  "#1f7a5a",
  "#2f6aa8",
  "#7a4fb0",
  "#b26a12",
  "#14808a",
  "#a8473f",
  "#45559e",
  "#9a3f6d",
];

/** The style of a path such as "/ar/radio" or "/radio/x" (the longest matching section). */
export function sectionStyle(path: string) {
  const p = path.replace(/^\/[a-z]{2}(?=\/|$)/, "").replace(/\/$/, "");
  let best = "";
  for (const k of Object.keys(SECTION_STYLE))
    if ((p === k || p.startsWith(`${k}/`)) && k.length >= best.length) best = k;
  return SECTION_STYLE[best]!;
}
