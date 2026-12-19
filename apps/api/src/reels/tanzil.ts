import { ReelsError } from "./errors";

/**
 * Reader for the Tanzil Quran text (Uthmani, with pause marks), kept verbatim in
 * data/sources/tanzil-quran-uthmani-marks-1.1.txt. The file is never edited.
 * Tanzil's file puts the basmala in front of ayah 1 of every surah except 1 and 9; the only change made
 * when reading is to leave that leading basmala out of those ayat, so ayah 1 is what the reciter reads as ayah 1.
 * Nothing else is touched: letters, marks and spacing come from the file as they are.
 */
export const TANZIL_ATTRIBUTION = {
  ar: "نص القرآن: مشروع تنزيل (tanzil.net)",
  en: "Quran text: Tanzil Project (tanzil.net)",
};

const BASMALA_WORDS = 4;
const bare = (s: string) => s.replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, "");

export function parseTanzil(file: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of file.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const [s, a, ...rest] = line.split("|");
    const surah = Number(s);
    const ayah = Number(a);
    let text = rest.join("|");
    if (!Number.isInteger(surah) || !Number.isInteger(ayah) || !text)
      throw new ReelsError("TEXT_MISMATCH", `bad Tanzil line: ${line.slice(0, 40)}`);
    if (ayah === 1 && surah !== 1 && surah !== 9) {
      const words = text.split(" ");
      if (bare(words[0] ?? "") === "بسم" && words.length > BASMALA_WORDS)
        text = words.slice(BASMALA_WORDS).join(" ");
    }
    out.set(`${surah}:${ayah}`, text);
  }
  return out;
}

export function tanzilAyah(map: Map<string, string>, key: string): string {
  const t = map.get(key);
  if (!t) throw new ReelsError("TEXT_MISMATCH", `no Tanzil text for ${key}`);
  return t;
}
