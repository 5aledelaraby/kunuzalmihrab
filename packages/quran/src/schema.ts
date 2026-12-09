import { SourceSchema } from "@mihrab/content";
import { z } from "zod";

/**
 * Canonical on-disk Quran dataset (data/quran). Every field comes from an external
 * verified source; nothing here is typed by hand or generated.
 */
export const SurahSchema = z
  .object({
    number: z.number().int().min(1).max(114),
    nameArabic: z.string().min(1),
    nameSimple: z.string().min(1),
    nameComplex: z.string().min(1),
    revelationPlace: z.enum(["makkah", "madinah"]),
    revelationOrder: z.number().int().min(1).max(114),
    bismillahPre: z.boolean(),
    versesCount: z.number().int().positive(),
    pages: z.tuple([z.number().int().positive(), z.number().int().positive()]),
  })
  .strict();
export type Surah = z.infer<typeof SurahSchema>;

export const AyahSchema = z
  .object({
    key: z.string().regex(/^\d{1,3}:\d{1,3}$/),
    surah: z.number().int().min(1).max(114),
    ayah: z.number().int().positive(),
    juz: z.number().int().min(1).max(30),
    hizb: z.number().int().min(1).max(60),
    rub: z.number().int().min(1).max(240),
    page: z.number().int().min(1).max(604),
    ruku: z.number().int().positive(),
    manzil: z.number().int().min(1).max(7),
    sajdah: z.number().int().positive().nullable(),
    /** Exactly as received from the source — never normalized. */
    textUthmani: z.string().min(1),
    /** Simple (imla'i) Arabic script, as received. Used for display option and search. */
    textSimple: z.string().min(1),
  })
  .strict();
export type Ayah = z.infer<typeof AyahSchema>;

export const TranslationSchema = z
  .object({
    id: z.string().regex(/^[a-z]{2}-[a-z0-9-]+$/),
    language: z.string().length(2),
    name: z.string().min(1),
    author: z.string().min(1),
    sourceId: z.string().min(1),
    /** Verse key → translated text (footnote markers removed; see manifest transforms). */
    verses: z.record(z.string().regex(/^\d{1,3}:\d{1,3}$/), z.string().min(1)),
  })
  .strict();
export type Translation = z.infer<typeof TranslationSchema>;

export const DatasetFileSchema = z.object({
  path: z.string(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  records: z.number().int().nonnegative(),
});

export const QuranManifestSchema = z.object({
  dataset: z.literal("quran"),
  schemaVersion: z.literal(1),
  generatedAt: z.string().datetime(),
  /** Named human who approved applying this import; null when applied before the approval gate existed. */
  approvedBy: z.string().min(1).nullable().optional(),
  sources: z.array(SourceSchema).min(1),
  editions: z.array(
    z.object({
      id: z.string(),
      /** Edition version; a text change always creates a new version (sacred text integrity layer). */
      version: z.number().int().positive(),
      kind: z.enum(["script", "translation"]),
      language: z.string().length(2),
      field: z.string(),
      sourceId: z.string(),
      script: z.string().optional(),
      orthography: z.string().optional(),
      /** Exact transformations applied to the source text, if any. */
      transforms: z.array(z.string()),
    }),
  ),
  /** Comparison with an independent provider. "needs_review" = a legitimate difference that a qualified reviewer must decide. */
  crossChecks: z.array(
    z.object({
      name: z.string(),
      against: z.string(),
      status: z.enum(["passed", "failed", "needs_review"]),
      detail: z.string(),
    }),
  ),
  /** Open questions that need scholarly review before anything is presented as settled. */
  reviewItems: z.array(
    z.object({
      topic: z.string(),
      note: z.string(),
      positions: z.array(z.object({ sourceId: z.string(), refs: z.array(z.string()) })),
    }),
  ),
  files: z.array(DatasetFileSchema),
});
export type QuranManifest = z.infer<typeof QuranManifestSchema>;
