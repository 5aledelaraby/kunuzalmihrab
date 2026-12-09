import { z } from "zod";

/**
 * Licence status of a source or dataset.
 * - verified:   usage terms were read and permit our use; attribution recorded.
 * - pending:    terms not yet confirmed. May be shown in development/staging only.
 * - restricted: terms forbid or limit our use (e.g. needs written permission).
 * - unknown:    nothing is known yet.
 */
export const LICENSE_STATUSES = ["verified", "pending", "restricted", "unknown"] as const;
export type LicenseStatus = (typeof LICENSE_STATUSES)[number];

export const SOURCE_KINDS = ["api", "dataset", "book", "website", "institution"] as const;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "kebab-case slug");

export const SourceSchema = z.object({
  id: slug,
  kind: z.enum(SOURCE_KINDS),
  title: z.string().min(1),
  titleAr: z.string().min(1).optional(),
  author: z.string().min(1).optional(),
  publisher: z.string().min(1).optional(),
  edition: z.string().min(1).optional(),
  url: z.string().url().optional(),
  docsUrl: z.string().url().optional(),
  termsUrl: z.string().url().optional(),
  retrievedAt: z.string().datetime(),
  verifiedAt: z.string().datetime().optional(),
  reviewer: z.string().min(1).optional(),
  licenseStatus: z.enum(LICENSE_STATUSES),
  /** Free text: what is known about the terms, and what still needs checking. */
  licenseNote: z.string().min(1),
  attribution: z.string().min(1).optional(),
  /** Authority for religious claims; web pages, snippets and AI output are never "authoritative". */
  authority: z.enum(["authoritative", "supporting", "non_authoritative", "unassessed"]).optional(),
  publicationYear: z.number().int().optional(),
  copyrightRestrictions: z.string().min(1).optional(),
});
export type Source = z.infer<typeof SourceSchema>;

/** A pointer from a content item to the exact place in a source. */
export const SourceReferenceSchema = z
  .object({
    sourceId: slug,
    volume: z.string().optional(),
    page: z.string().optional(),
    chapter: z.string().optional(),
    hadithRef: z.string().optional(),
    verseRef: z
      .string()
      .regex(/^\d{1,3}:\d{1,3}(?:-\d{1,3})?$/)
      .optional(),
    note: z.string().optional(),
  })
  .strict();
export type SourceReference = z.infer<typeof SourceReferenceSchema>;

/**
 * Whether content under this licence may be displayed.
 * Production shows only verified sources; development and staging may also show
 * pending ones (clearly labelled) so the product can be built and reviewed.
 */
export function isDisplayable(status: LicenseStatus, opts: { allowUnverified: boolean }): boolean {
  if (status === "verified") return true;
  if (status === "pending") return opts.allowUnverified;
  return false;
}
