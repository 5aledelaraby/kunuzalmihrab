import { z } from "zod";
import { getJson, type HttpOptions } from "./http";
import { PROVIDERS } from "./providers";

const ChapterSchema = z.object({
  id: z.number().int(),
  revelation_place: z.enum(["makkah", "madinah"]),
  revelation_order: z.number().int(),
  bismillah_pre: z.boolean(),
  name_simple: z.string(),
  name_complex: z.string(),
  name_arabic: z.string(),
  verses_count: z.number().int(),
  pages: z.tuple([z.number().int(), z.number().int()]),
});
export type QuranComChapter = z.infer<typeof ChapterSchema>;

const VerseSchema = z.object({
  verse_number: z.number().int(),
  verse_key: z.string(),
  hizb_number: z.number().int(),
  rub_el_hizb_number: z.number().int(),
  ruku_number: z.number().int(),
  manzil_number: z.number().int(),
  sajdah_number: z.number().int().nullable(),
  page_number: z.number().int(),
  juz_number: z.number().int(),
  text_uthmani: z.string(),
  text_imlaei_simple: z.string(),
  translations: z.array(z.object({ resource_id: z.number().int(), text: z.string() })).optional(),
});
export type QuranComVerse = z.infer<typeof VerseSchema>;

const VersesPageSchema = z.object({
  verses: z.array(VerseSchema),
  pagination: z.object({
    current_page: z.number().int(),
    next_page: z.number().int().nullable(),
    total_records: z.number().int(),
  }),
});

export class QuranComProvider {
  readonly descriptor = PROVIDERS.quranCom;
  constructor(private readonly http: Omit<HttpOptions, "provider"> = {}) {}

  private opts(): HttpOptions {
    return { ...this.http, provider: this.descriptor.id };
  }

  async chapters(): Promise<QuranComChapter[]> {
    const url = `${this.descriptor.baseUrl}/chapters?language=ar`;
    const data = await getJson(url, z.object({ chapters: z.array(ChapterSchema) }), this.opts());
    return data.chapters;
  }

  /** All verses of a chapter (follows pagination), with optional translation resource ids. */
  async versesByChapter(chapter: number, translationIds: number[] = []): Promise<QuranComVerse[]> {
    const out: QuranComVerse[] = [];
    let page: number | null = 1;
    while (page !== null) {
      const params: URLSearchParams = new URLSearchParams({
        fields: "text_uthmani,text_imlaei_simple",
        per_page: "50",
        page: String(page),
      });
      if (translationIds.length) params.set("translations", translationIds.join(","));
      const url: string = `${this.descriptor.baseUrl}/verses/by_chapter/${chapter}?${params}`;
      const data: z.infer<typeof VersesPageSchema> = await getJson(url, VersesPageSchema, this.opts());
      out.push(...data.verses);
      page = data.pagination.next_page;
      if (out.length > data.pagination.total_records)
        throw new Error(`pagination overflow for chapter ${chapter}`);
    }
    return out;
  }
}

/** Remove footnote markers (<sup foot_note=…>n</sup>) and any other tags from a translation string. */
export function stripTranslationMarkup(text: string): string {
  return text
    .replace(/<sup[^>]*>.*?<\/sup>/gs, "")
    .replace(/<[^>]+>/g, "")
    // Nested or broken markup such as "<<b>script>" can leave a tag behind; drop any stray brackets.
    .replace(/[<>]/g, "")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}
