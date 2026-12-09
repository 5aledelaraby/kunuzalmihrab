/**
 * Review requirements per content type (Addendum V2 §3). Field and check lists come
 * from the addendum's examples.
 *
 * Approvals are counted in two separate tracks, and the project owner's approval is
 * never one of them (it lives in owner_approvals):
 *  - editorial: completeness, sources, wording, presentation;
 *  - scholarly: religious correctness, by a reviewer with a verified credential in a
 *    matching discipline.
 *
 * PROPOSED — the counts (1 editorial + 1 scholarly for every type) and the discipline
 * lists are conservative placeholders until the owner sets them per type. They are
 * mirrored in the database (review_requirements, migration 0008) so a direct SQL write
 * cannot approve or publish with fewer approvals.
 */
export const CONTENT_TYPES = [
  "quran_text",
  "hadith",
  "tafsir",
  "fiqh",
  "fatwa",
  "historical",
  "supplication",
  "article",
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

/** Scholarly disciplines a reviewer credential can name. PROPOSED list. */
export const DISCIPLINES = [
  "quran",
  "tafsir",
  "hadith",
  "fiqh",
  "aqidah",
  "seerah_history",
  "arabic_language",
] as const;
export type Discipline = (typeof DISCIPLINES)[number];

export interface ReviewRequirement {
  /** Fields that must be present before approval. */
  requiredFields: readonly string[];
  /** Fields required "where available" — reported as warnings, not blockers. */
  recommendedFields: readonly string[];
  /** Automated checks that must have passed (they verify structure, never authenticity). */
  requiredChecks: readonly string[];
  /** Distinct editorial approvals needed (humans with an active editorial credential, not the author). */
  requiredEditorialApprovals: number;
  /** Distinct scholarly approvals needed (humans with an active scholarly credential, not the author). */
  requiredScholarlyApprovals: number;
  /** A scholarly approval counts only from a credential in one of these disciplines. */
  scholarlyDisciplines: readonly Discipline[];
  /** A primary reference to an authoritative source is mandatory. */
  requiresAuthoritativePrimary: boolean;
}

export const DEFAULT_REQUIREMENTS: Readonly<Record<ContentType, ReviewRequirement>> = {
  quran_text: {
    requiredFields: ["edition", "dataset_checksum", "source"],
    recommendedFields: ["script", "orthography"],
    requiredChecks: ["quran_text_integrity", "canonical_lock"],
    requiredEditorialApprovals: 1,
    requiredScholarlyApprovals: 1,
    scholarlyDisciplines: ["quran"],
    requiresAuthoritativePrimary: true,
  },
  hadith: {
    requiredFields: ["collection", "reference", "grading_attribution"],
    recommendedFields: ["narrator_information"],
    requiredChecks: ["hadith_reference"],
    requiredEditorialApprovals: 1,
    requiredScholarlyApprovals: 1,
    scholarlyDisciplines: ["hadith"],
    requiresAuthoritativePrimary: true,
  },
  tafsir: {
    requiredFields: ["tafsir_source", "author", "edition", "precise_reference"],
    recommendedFields: [],
    requiredChecks: ["verse_reference"],
    requiredEditorialApprovals: 1,
    requiredScholarlyApprovals: 1,
    scholarlyDisciplines: ["tafsir", "quran"],
    requiresAuthoritativePrimary: true,
  },
  fiqh: {
    requiredFields: ["school_or_scholar_attribution", "disagreement"],
    recommendedFields: ["ruling_standing"],
    requiredChecks: [],
    requiredEditorialApprovals: 1,
    requiredScholarlyApprovals: 1,
    scholarlyDisciplines: ["fiqh"],
    requiresAuthoritativePrimary: true,
  },
  fatwa: {
    requiredFields: ["issuer", "issued_date", "source", "scope"],
    recommendedFields: [],
    requiredChecks: [],
    requiredEditorialApprovals: 1,
    requiredScholarlyApprovals: 1,
    scholarlyDisciplines: ["fiqh"],
    requiresAuthoritativePrimary: true,
  },
  historical: {
    requiredFields: ["source_classification"],
    recommendedFields: ["uncertainty"],
    requiredChecks: [],
    requiredEditorialApprovals: 1,
    requiredScholarlyApprovals: 1,
    scholarlyDisciplines: ["seerah_history"],
    requiresAuthoritativePrimary: true,
  },
  supplication: {
    requiredFields: ["source"],
    recommendedFields: ["grading", "repeat_count_source"],
    requiredChecks: [],
    requiredEditorialApprovals: 1,
    requiredScholarlyApprovals: 1,
    scholarlyDisciplines: ["hadith", "fiqh"],
    requiresAuthoritativePrimary: true,
  },
  article: {
    requiredFields: ["references"],
    recommendedFields: [],
    requiredChecks: [],
    requiredEditorialApprovals: 1,
    requiredScholarlyApprovals: 1,
    scholarlyDisciplines: DISCIPLINES,
    requiresAuthoritativePrimary: true,
  },
};
