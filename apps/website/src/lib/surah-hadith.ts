/**
 * Hadith of Sahih al-Bukhari and Sahih Muslim that speak of a surah, for the end of its page. Each
 * is a number in the collections the site already shows (lib/hadith-books.ts), printed whole and as
 * it stands there: no text, meaning or grading is added here. Besides these two collections there is
 * only one hadith of at-Tirmidhi, whose own text says that he judged it hasan. A surah with nothing
 * in them has no section.
 */
import { formatNumber } from "@mihrab/i18n";
import { bookTitle, collection } from "./hadith-books";

export type HadithRef = ["bukhari" | "muslim" | "tirmidhi" | "ibnmajah", number];

/** `asked` marks the surahs whose hadith are about the merit of reading them. */
const REFS: Record<number, { asked?: true; refs: HadithRef[] }> = {
  1: {
    asked: true,
    refs: [
      ["bukhari", 5006],
      ["bukhari", 756],
      ["bukhari", 4704],
    ],
  },
  2: {
    asked: true,
    refs: [
      ["muslim", 780],
      ["bukhari", 5009],
      ["muslim", 810],
    ],
  },
  3: { asked: true, refs: [["muslim", 805]] },
  5: { refs: [["bukhari", 45]] },
  8: { refs: [["bukhari", 4882]] },
  9: {
    refs: [
      ["bukhari", 4882],
      ["bukhari", 4605],
    ],
  },
  17: { refs: [["bukhari", 4994]] },
  18: {
    asked: true,
    refs: [
      ["muslim", 809],
      ["bukhari", 5011],
    ],
  },
  19: { refs: [["bukhari", 4994]] },
  20: { refs: [["bukhari", 4994]] },
  21: { refs: [["bukhari", 4994]] },
  32: { refs: [["bukhari", 891]] },
  48: {
    asked: true,
    refs: [
      ["bukhari", 5012],
      ["bukhari", 5034],
    ],
  },
  50: {
    refs: [
      ["muslim", 872],
      ["muslim", 891],
    ],
  },
  52: { refs: [["bukhari", 765]] },
  53: { refs: [["bukhari", 1070]] },
  54: { refs: [["muslim", 891]] },
  59: { refs: [["bukhari", 4882]] },
  62: { refs: [["bukhari", 4897]] },
  63: { refs: [["bukhari", 4900]] },
  67: { asked: true, refs: [["tirmidhi", 2891]] },
  76: { refs: [["bukhari", 891]] },
  77: { refs: [["bukhari", 763]] },
  84: { refs: [["bukhari", 768]] },
  93: { refs: [["bukhari", 4950]] },
  95: { refs: [["bukhari", 769]] },
  98: { refs: [["bukhari", 4959]] },
  99: { refs: [["bukhari", 4963]] },
  108: {
    refs: [
      ["bukhari", 6581],
      ["bukhari", 4964],
    ],
  },
  109: { refs: [["muslim", 726]] },
  110: { refs: [["bukhari", 4967]] },
  111: { refs: [["bukhari", 4971]] },
  112: {
    asked: true,
    refs: [
      ["bukhari", 5013],
      ["bukhari", 7375],
      ["muslim", 726],
    ],
  },
  113: {
    asked: true,
    refs: [
      ["bukhari", 5017],
      ["bukhari", 5016],
    ],
  },
  114: {
    asked: true,
    refs: [
      ["bukhari", 5017],
      ["bukhari", 5016],
    ],
  },
};

export interface QuotedHadith {
  text: string;
  /** «صحيح مسلم، كتاب صلاة المسافرين وقصرها، حديث ٨٠٩» */
  source: string;
  href: string;
}

export function hadithByNumber([id, n]: HadithRef): QuotedHadith {
  const c = collection(id);
  for (const b of c?.books ?? []) {
    const hit = b.h.find((h) => h[0] === String(n));
    if (hit)
      return {
        text: hit[1],
        source: `${c!.ar}، ${bookTitle(b, true)}، حديث ${formatNumber("ar", n)}`,
        href: `/ar/hadith/${id}/${b.n}#h${n}`,
      };
  }
  throw new Error(`Hadith ${id} ${n} is not in data/hadith/collections.json`);
}

/** Whether the page of a surah has a section on the merit of reading it. */
export const hasMerit = (surah: number): boolean => REFS[surah]?.asked === true;

const AYAH_REFS: Record<string, { title: string; ref: HadithRef }> = {
  "2:255": { title: "ما فضل آية الكرسي؟", ref: ["muslim", 810] },
  "2:285": { title: "ما فضل الآيتين من آخر سورة البقرة؟", ref: ["bukhari", 5009] },
  "2:286": { title: "ما فضل الآيتين من آخر سورة البقرة؟", ref: ["bukhari", 5009] },
  "5:3": { title: "الآية في الحديث الصحيح", ref: ["bukhari", 45] },
};

export function hadithOfAyah(key: string): { title: string; list: QuotedHadith[] } | undefined {
  const x = AYAH_REFS[key];
  return x && { title: x.title, list: [hadithByNumber(x.ref)] };
}

export function hadithOfSurah(
  surah: number,
  full: string,
): { title: string; list: QuotedHadith[] } | undefined {
  const x = REFS[surah];
  return (
    x && {
      title: x.asked ? `ما فضل ${full}؟` : `${full} في الحديث الصحيح`,
      list: x.refs.map(hadithByNumber),
    }
  );
}
