import { SourceSchema } from "@mihrab/content";
import { z } from "zod";

/** On-disk reciter dataset (data/reciters), imported from MP3Quran with provenance. */
export const RecitationSchema = z
  .object({
    id: z.number().int().positive(),
    nameAr: z.string().min(1),
    nameEn: z.string().min(1).nullable(),
    riwayahId: z.number().int().positive(),
    moshafTypeId: z.number().int().positive(),
    server: z.string().url().startsWith("https://"),
    surahs: z.array(z.number().int().min(1).max(114)),
  })
  .strict();
export type Recitation = z.infer<typeof RecitationSchema>;

export const ReciterSchema = z
  .object({
    id: z.number().int().positive(),
    nameAr: z.string().min(1),
    nameEn: z.string().min(1).nullable(),
    recitations: z.array(RecitationSchema).min(1),
  })
  .strict();
export type Reciter = z.infer<typeof ReciterSchema>;

export const NamedSchema = z
  .object({
    id: z.number().int().positive(),
    nameAr: z.string().min(1),
    nameEn: z.string().min(1).nullable(),
  })
  .strict();
export type Riwayah = z.infer<typeof NamedSchema>;

export const RecitersManifestSchema = z.object({
  dataset: z.literal("reciters"),
  schemaVersion: z.literal(1),
  generatedAt: z.string().datetime(),
  sources: z.array(SourceSchema).min(1),
  warnings: z.array(z.string()),
  files: z.array(
    z.object({ path: z.string(), sha256: z.string().regex(/^[0-9a-f]{64}$/), records: z.number().int() }),
  ),
});
export type RecitersManifest = z.infer<typeof RecitersManifestSchema>;

export interface ReciterIssue {
  code: string;
  message: string;
  ref?: string;
}

/** Referential and structural checks for the reciter dataset. */
export function verifyReciters(reciters: readonly Reciter[], riwayat: readonly Riwayah[]): ReciterIssue[] {
  const issues: ReciterIssue[] = [];
  const riwayahIds = new Set(riwayat.map((r) => r.id));
  const reciterIds = new Set<number>();
  const recitationIds = new Set<number>();
  for (const r of reciters) {
    if (reciterIds.has(r.id))
      issues.push({ code: "reciter.duplicate", message: "duplicate reciter id", ref: String(r.id) });
    reciterIds.add(r.id);
    for (const m of r.recitations) {
      if (recitationIds.has(m.id))
        issues.push({ code: "recitation.duplicate", message: "duplicate recitation id", ref: String(m.id) });
      recitationIds.add(m.id);
      if (!riwayahIds.has(m.riwayahId))
        issues.push({
          code: "recitation.riwayah",
          message: `unknown riwayah ${m.riwayahId}`,
          ref: String(m.id),
        });
      if (m.surahs.length === 0)
        issues.push({ code: "recitation.empty", message: "no surahs", ref: String(m.id) });
      const sorted = [...new Set(m.surahs)].sort((a, b) => a - b);
      if (sorted.join() !== m.surahs.join())
        issues.push({ code: "recitation.surahs", message: "surahs not unique/sorted", ref: String(m.id) });
    }
  }
  return issues;
}
