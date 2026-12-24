/**
 * Words of the tools under an ayah. Arabic and English are written where they are used; the other
 * languages come with the page (components/AyahToolWords.astro, from lib/ayah-tools-tr/<language>.json).
 */
let from: Element | null = null;
let words: Record<string, string> = {};

export const isArabic = () => document.documentElement.lang === "ar";

export function tr(arabic: string, english: string): string {
  if (isArabic()) return arabic;
  const here = document.querySelector("[data-ayah-tool-words]");
  if (here !== from) {
    from = here;
    words = here ? (JSON.parse(here.textContent || "{}") as Record<string, string>) : {};
  }
  return words[english] ?? english;
}
