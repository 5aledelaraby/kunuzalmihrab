/**
 * Surah names whose spelling the source gets wrong (hamza on or off the alef). data/quran keeps the
 * names as received, under their checksum; what the site shows is corrected here.
 * Owner decision 2026-12-26.
 */
const SPELLING: Readonly<Record<number, readonly [received: string, correct: string]>> = {
  14: ["ابراهيم", "إبراهيم"],
  76: ["الانسان", "الإنسان"],
  82: ["الإنفطار", "الانفطار"],
  84: ["الإنشقاق", "الانشقاق"],
};

/** The name of surah `number`, or a label that holds it ("سورة ابراهيم"), with the correct spelling. */
export function correctSurahName(number: number, text: string): string {
  const fix = SPELLING[number];
  return fix ? text.replace(fix[0], fix[1]) : text;
}
