import { z } from "zod";
import { getJson, type HttpOptions } from "./http";
import { PROVIDERS } from "./providers";

const MoshafSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  server: z.string().url(),
  rewaya_id: z.number().int(),
  surah_total: z.number().int(),
  moshaf_type: z.number().int(),
  surah_list: z.string(),
});

const ReciterSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  letter: z.string().optional(),
  date: z.string().nullable().optional(),
  moshaf: z.array(MoshafSchema),
});
export type Mp3QuranReciter = z.infer<typeof ReciterSchema>;

const RiwayahSchema = z.object({ id: z.number().int(), name: z.string() });
export type Mp3QuranRiwayah = z.infer<typeof RiwayahSchema>;

const MoshafTypeSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  moshaf_id: z.number().int(),
  moshaf_type: z.number().int(),
});
export type Mp3QuranMoshafType = z.infer<typeof MoshafTypeSchema>;

const RadioSchema = z.object({ id: z.number().int(), name: z.string(), url: z.string().url() });
export type Mp3QuranRadio = z.infer<typeof RadioSchema>;

export type Mp3QuranLanguage = "ar" | "eng";

/** Parse "1,2,3" → [1,2,3], rejecting anything outside 1..114 and duplicates. */
export function parseSurahList(list: string): number[] {
  const nums = list
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map(Number);
  if (nums.some((n) => !Number.isInteger(n) || n < 1 || n > 114))
    throw new Error(`invalid surah_list "${list.slice(0, 60)}"`);
  return [...new Set(nums)].sort((a, b) => a - b);
}

export class Mp3QuranProvider {
  readonly descriptor = PROVIDERS.mp3quran;
  constructor(private readonly http: Omit<HttpOptions, "provider"> = {}) {}

  private get<S extends z.ZodTypeAny>(path: string, schema: S) {
    return getJson(`${this.descriptor.baseUrl}/${path}`, schema, {
      ...this.http,
      provider: this.descriptor.id,
    });
  }

  async reciters(language: Mp3QuranLanguage): Promise<Mp3QuranReciter[]> {
    return (await this.get(`reciters?language=${language}`, z.object({ reciters: z.array(ReciterSchema) })))
      .reciters;
  }

  async riwayat(language: Mp3QuranLanguage): Promise<Mp3QuranRiwayah[]> {
    return (await this.get(`riwayat?language=${language}`, z.object({ riwayat: z.array(RiwayahSchema) })))
      .riwayat;
  }

  async moshafTypes(language: Mp3QuranLanguage): Promise<Mp3QuranMoshafType[]> {
    return (await this.get(`moshaf?language=${language}`, z.object({ riwayat: z.array(MoshafTypeSchema) })))
      .riwayat;
  }

  /** Phase 3 (radio). Adapter is ready; not imported yet. */
  async radios(language: Mp3QuranLanguage): Promise<Mp3QuranRadio[]> {
    return (await this.get(`radios?language=${language}`, z.object({ radios: z.array(RadioSchema) }))).radios;
  }
}
