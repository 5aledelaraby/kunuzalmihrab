import { entityId, parseEntityId } from "@mihrab/knowledge-core";
import { z } from "zod";

/**
 * Hadith domain model (Addendum V2 §5). Original matn, collection reference, variants,
 * narrator chains and gradings are distinct fields and records. Different narrations are
 * never collapsed into one record: a variant is its own hadith linked by `has_variant`.
 * No hadith data is shipped yet; this model is enforced by schema and database constraints.
 */
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const personId = z
  .string()
  .refine((s) => parseEntityId(s).ok && s.startsWith("person:"), "must be a person entity id");

export const HadithRefSchema = z
  .object({
    collection: slug,
    /** Numbering scheme of the printed/digital edition used (numbering differs between editions). */
    scheme: slug,
    number: z.string().regex(/^[0-9a-z.-]+$/),
    book: z.string().optional(),
    chapter: z.string().optional(),
  })
  .strict();
export type HadithRef = z.infer<typeof HadithRefSchema>;

export const hadithEntityId = (r: HadithRef) => entityId("hadith", `${r.collection}/${r.scheme}/${r.number}`);

export const SourcedSchema = z
  .object({ sourceId: slug, volume: z.string().optional(), page: z.string().optional() })
  .strict();

export const MatnSchema = z
  .object({
    language: z.string().length(2),
    /** Exactly as in the source edition; never normalized or edited. */
    text: z.string().min(1),
    original: z.boolean(),
    source: SourcedSchema,
    /** Required for translations: who translated, and from which edition. */
    translator: z.string().min(1).optional(),
  })
  .strict()
  .refine((m) => m.original || m.translator, { message: "a translated matn must name its translator" })
  .refine((m) => !m.original || m.language === "ar", { message: "the original matn is Arabic" });

export const IsnadLinkSchema = z
  .object({
    position: z.number().int().positive(),
    narrator: personId,
    transmissionTerm: z.string().optional(),
  })
  .strict();

export const IsnadChainSchema = z
  .object({
    index: z.number().int().positive(),
    links: z.array(IsnadLinkSchema).min(1),
    source: SourcedSchema,
  })
  .strict()
  .refine((c) => c.links.every((l, i) => l.position === i + 1), {
    message: "isnad positions must run 1..n without gaps",
  });

export const GRADES = [
  "sahih",
  "sahih_li_ghayrihi",
  "hasan",
  "hasan_li_ghayrihi",
  "daif",
  "daif_jiddan",
  "mawdu",
  "other",
] as const;

/** A grading is always attributed to a named grader and a source; one hadith may have several. */
export const GradingSchema = z
  .object({
    grade: z.enum(GRADES),
    /** The grader's wording as it appears in the source. */
    gradeText: z.string().min(1),
    grader: personId,
    source: SourcedSchema,
    note: z.string().optional(),
  })
  .strict();

export const HadithRecordSchema = z
  .object({
    ref: HadithRefSchema,
    matn: z.array(MatnSchema).min(1),
    isnad: z.array(IsnadChainSchema),
    gradings: z.array(GradingSchema),
    /** Other narrations of the same report — separate hadith records, referenced by id. */
    variants: z.array(HadithRefSchema),
  })
  .strict();
export type HadithRecord = z.infer<typeof HadithRecordSchema>;

/** Record-level rules beyond the schema. Returns problems (empty = valid). */
export function validateHadith(input: unknown): string[] {
  const parsed = HadithRecordSchema.safeParse(input);
  if (!parsed.success) return parsed.error.issues.map((i) => `${i.path.join(".") || "record"}: ${i.message}`);
  const h = parsed.data;
  const errors: string[] = [];
  const originals = h.matn.filter((m) => m.original);
  if (originals.length !== 1)
    errors.push(`exactly one original Arabic matn is required (found ${originals.length})`);
  const self = hadithEntityId(h.ref);
  if (h.variants.some((v) => hadithEntityId(v) === self)) errors.push("a hadith cannot be its own variant");
  const chainIdx = h.isnad.map((c) => c.index);
  if (new Set(chainIdx).size !== chainIdx.length) errors.push("isnad chain indexes must be unique");
  const graders = h.gradings.map((g) => `${g.grader}|${g.source.sourceId}`);
  if (new Set(graders).size !== graders.length)
    errors.push("duplicate grading from the same grader and source");
  return errors;
}
