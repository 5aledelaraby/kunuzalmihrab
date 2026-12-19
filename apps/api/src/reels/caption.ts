import { canonicalText } from "./text-timing";
import type { RightsRecord } from "./rights";

/**
 * Caption for a Reel: the verses exactly as in the canonical text, the reference, the reciter,
 * the source credit required by the rights record, and a link to the ayah page.
 */
export function buildCaption(input: {
  ayat: { key: string; text: string }[];
  surahNameAr: string;
  rights: RightsRecord;
  link: string;
  /** Source line for the Quran text (Tanzil asks for its name and a link). */
  textSource?: string;
}): string {
  const verses = input.ayat.map((a) => canonicalText(a.text)).join(" ");
  const first = input.ayat[0]?.key ?? "";
  const last = input.ayat[input.ayat.length - 1]?.key ?? "";
  const range = first === last ? first : `${first} – ${last}`;
  return [
    verses,
    `${input.surahNameAr} (${range})`,
    `القارئ: ${input.rights.reciterNameAr}`,
    input.rights.attribution.ar,
    ...(input.textSource ? [input.textSource] : []),
    input.link,
    "كنوز المحراب · kunuzalmihrab.com",
  ].join("\n\n");
}
