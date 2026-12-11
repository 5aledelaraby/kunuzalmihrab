/**
 * Quran Foundation's Madani Mushaf fonts (QCF V2): one font per mushaf page, each word drawn as a
 * glyph exactly as printed. Shared by the mushaf view (scripts/mushaf.ts) and the verse-by-verse
 * text (scripts/qcf-verses.ts). Fonts are loaded from Quran Foundation's CDN, page by page.
 */
import { qget } from "./qcom";

export interface QWord {
  position: number;
  char_type_name: string;
  code_v2: string;
  text_qpc_hafs: string;
  line_number: number;
  page_number: number;
  /** Only in chapterVerses: the word's meaning, its reading in Latin letters, and its audio. */
  translation?: { text: string | null; language_name?: string };
  transliteration?: { text: string | null };
  audio_url?: string | null;
}
export interface QVerse {
  verse_key: string;
  words: QWord[];
}

const FONT_BASE = "https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/";
const loaded = new Map<number, Promise<boolean>>();

/** Loads the page's font (once); resolves false when it cannot be loaded. */
export function pageFont(page: number): Promise<boolean> {
  let p = loaded.get(page);
  if (!p) {
    const face = new FontFace(`qcf-p${page}`, `url(${FONT_BASE}p${page}.woff2) format("woff2")`, {
      display: "block",
    });
    p = face
      .load()
      .then((f) => {
        document.fonts.add(f);
        return true;
      })
      .catch(() => false);
    loaded.set(page, p);
  }
  return p;
}

/** The verses of a mushaf page with their words (glyph codes, line numbers, pages). */
export async function pageVerses(page: number): Promise<QVerse[]> {
  return (
    await qget<{ verses: QVerse[] }>(
      `/verses/by_page/${page}?words=true&word_fields=code_v2,text_qpc_hafs,line_number,page_number&mushaf=1&per_page=50`,
    )
  ).verses;
}

/** Up to 50 verses of a surah (chunk 1 = ayahs 1–50, 2 = 51–100…) with their words. */
export async function chapterVerses(surah: number, chunk: number, language = "en"): Promise<QVerse[]> {
  return (
    await qget<{ verses: QVerse[] }>(
      `/verses/by_chapter/${surah}?words=true&word_fields=code_v2,text_qpc_hafs,line_number,page_number&mushaf=1&per_page=50&page=${chunk}&language=${language}`,
    )
  ).verses;
}
