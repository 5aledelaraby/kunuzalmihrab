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

export const SECTION_STYLE: Record<string, { icon: SectionIcon; c: string }> = {
  "": { icon: "homeV", c: "#1f7a5a" },
  "/quran": { icon: "quran", c: "#1f7a5a" },
  "/quran/page": { icon: "mushaf", c: "#2b7d6e" },
  "/hifz": { icon: "brain", c: "#14808a" },
  "/reciters": { icon: "micVintage", c: "#2f6aa8" },
  "/radio": { icon: "radio", c: "#b07a1f" },
  "/khatma": { icon: "khatma", c: "#45559e" },
  "/prayer": { icon: "mosque", c: "#2f6aa8" },
  "/media": { icon: "film", c: "#9a3f6d" },
  "/topics": { icon: "tags", c: "#2b7d6e" },
  "/duas": { icon: "handHeart", c: "#b0476b" },
  "/tajweed": { icon: "school", c: "#b0476b" },
  "/games": { icon: "quiz", c: "#c07a1a" },
  "/bookmarks": { icon: "bookmark", c: "#8a6a3a" },
  "/adhkar": { icon: "beads", c: "#7a4fb0" },
  "/hadith": { icon: "scrollText", c: "#a8473f" },
  "/explore": { icon: "globe", c: "#3d6b9e" },
  "/search": { icon: "search", c: "#55606e" },
  "/encyclopedia": { icon: "bookshelf", c: "#7b5a2e" },
  "/library": { icon: "libraryBooks", c: "#5b6abf" },
  "/contact": { icon: "message", c: "#c2557a" },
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
