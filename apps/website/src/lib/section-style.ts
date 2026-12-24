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
 * for small places. "k/…" = the site's own 3D pictures in public/icons/k (made for the site with
 * Canva's image generator, owned by the site); other names = public/icons/c (Microsoft Fluent
 * Emoji 3D, MIT licence).
 */
export const SECTION_STYLE: Record<string, { icon: SectionIcon; c: string; img: string }> = {
  "": { icon: "homeV", c: "#1f7a5a", img: "k/home" },
  "/quran": { icon: "quran", c: "#1f7a5a", img: "k/quran" },
  "/quran/page": { icon: "mushaf", c: "#2b7d6e", img: "k/mushaf" },
  "/hifz": { icon: "brain", c: "#14808a", img: "k/hifz" },
  "/reciters": { icon: "micVintage", c: "#2f6aa8", img: "studio_microphone" },
  "/radio": { icon: "radio", c: "#b07a1f", img: "radio" },
  "/khatma": { icon: "khatma", c: "#45559e", img: "spiral_calendar" },
  "/prayer": { icon: "mosque", c: "#2f6aa8", img: "k/prayer" },
  "/qibla": { icon: "compass", c: "#45559e", img: "kaaba" },
  "/media": { icon: "film", c: "#9a3f6d", img: "clapper_board" },
  "/topics": { icon: "tags", c: "#2b7d6e", img: "label" },
  "/duas": { icon: "handHeart", c: "#b0476b", img: "palms_up_together" },
  "/tajweed": { icon: "school", c: "#b0476b", img: "graduation_cap" },
  "/games": { icon: "quiz", c: "#c07a1a", img: "bullseye" },
  "/bookmarks": { icon: "bookmark", c: "#8a6a3a", img: "bookmark" },
  "/adhkar": { icon: "beads", c: "#7a4fb0", img: "k/adhkar" },
  "/hadith": { icon: "scrollText", c: "#a8473f", img: "k/hadith" },
  "/asmaa": { icon: "sparkle", c: "#b26a12", img: "star_and_crescent" },
  "/explore": { icon: "globe", c: "#3d6b9e", img: "compass" },
  "/search": { icon: "search", c: "#55606e", img: "magnifier" },
  "/encyclopedia": { icon: "bookshelf", c: "#7b5a2e", img: "books" },
  "/library": { icon: "libraryBooks", c: "#5b6abf", img: "card_index_dividers" },
  "/contact": { icon: "message", c: "#c2557a", img: "envelope" },
  "/stories": { icon: "book", c: "#7a4fb0", img: "story_book" },
  "/quran/fahras": { icon: "listView", c: "#2b7d6e", img: "bookmark_tabs" },
  "/quran/juz": { icon: "pageView", c: "#14808a", img: "input_numbers" },
  "/quran/hizb": { icon: "pageView", c: "#2f6aa8", img: "card_file_box" },
  "/quran/sajdah": { icon: "sparkle", c: "#b07a1f", img: "star_and_crescent" },
  "/tajweed/practice": { icon: "sparkle", c: "#b0476b", img: "light_bulb" },
  "/tajweed/check": { icon: "quiz", c: "#c07a1a", img: "memo" },
  "/guides": { icon: "scrollText", c: "#5b6abf", img: "scroll" },
  "/sources": { icon: "library", c: "#55606e", img: "notebook" },
  "/install": { icon: "share", c: "#1f7a5a", img: "mobile_phone" },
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
