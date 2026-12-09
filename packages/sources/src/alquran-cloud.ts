import { z } from "zod";
import { getJson, type HttpOptions } from "./http";
import { PROVIDERS } from "./providers";

const MetaSchema = z.object({
  code: z.literal(200),
  data: z.object({
    ayahs: z.object({ count: z.number().int() }),
    surahs: z.object({
      count: z.number().int(),
      references: z.array(
        z.object({ number: z.number().int(), numberOfAyahs: z.number().int(), revelationType: z.string() }),
      ),
    }),
    juzs: z.object({
      count: z.number().int(),
      references: z.array(z.object({ surah: z.number().int(), ayah: z.number().int() })),
    }),
    sajdas: z.object({
      count: z.number().int(),
      references: z.array(z.object({ surah: z.number().int(), ayah: z.number().int() })),
    }),
    pages: z.object({ count: z.number().int() }),
  }),
});
export type AlQuranCloudMeta = z.infer<typeof MetaSchema>["data"];

/** Second, independent source used to cross-check the primary Quran import. */
export class AlQuranCloudProvider {
  readonly descriptor = PROVIDERS.alQuranCloud;
  constructor(private readonly http: Omit<HttpOptions, "provider"> = {}) {}

  async meta(): Promise<AlQuranCloudMeta> {
    const data = await getJson(`${this.descriptor.baseUrl}/meta`, MetaSchema, {
      ...this.http,
      provider: this.descriptor.id,
    });
    return data.data;
  }
}
