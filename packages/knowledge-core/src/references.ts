import { z } from "zod";

/**
 * Role of a reference for a claim (Addendum V2 §2): a primary source, a secondary
 * explanation, or an editorial summary. One claim may carry several references.
 */
export const REFERENCE_ROLES = ["primary", "secondary", "editorial_summary"] as const;
export type ReferenceRole = (typeof REFERENCE_ROLES)[number];

/**
 * Authority of a source. Unverified web pages, search snippets and AI-generated answers
 * are never "authoritative" (Addendum V2 §2); they may at most be recorded as
 * "non_authoritative" leads for editors.
 */
export const SOURCE_AUTHORITY = ["authoritative", "supporting", "non_authoritative", "unassessed"] as const;
export type SourceAuthority = (typeof SOURCE_AUTHORITY)[number];

export const EntityReferenceSchema = z
  .object({
    entityId: z.string().min(3),
    /** Which claim or field the reference supports (e.g. "grading", "matn", "translation"). */
    claim: z.string().min(1).optional(),
    sourceId: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    role: z.enum(REFERENCE_ROLES),
    volume: z.string().optional(),
    page: z.string().optional(),
    chapter: z.string().optional(),
    section: z.string().optional(),
    hadithNumber: z.string().optional(),
    verseRef: z
      .string()
      .regex(/^\d{1,3}:\d{1,3}(?:-\d{1,3})?$/)
      .optional(),
    url: z.string().url().optional(),
    accessedAt: z.string().datetime().optional(),
    note: z.string().optional(),
  })
  .strict();
export type EntityReference = z.infer<typeof EntityReferenceSchema>;

export interface ReferenceForClaim {
  role: ReferenceRole;
  sourceAuthority: SourceAuthority;
}

/**
 * A religious claim is supported only when at least one reference is a primary
 * reference to an authoritative source. Secondary and editorial references add
 * context but never replace it.
 */
export function hasAuthoritativePrimary(refs: readonly ReferenceForClaim[]): boolean {
  return refs.some((r) => r.role === "primary" && r.sourceAuthority === "authoritative");
}
