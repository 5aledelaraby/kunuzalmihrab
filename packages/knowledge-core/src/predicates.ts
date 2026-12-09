import { kindOf } from "./ids";
import type { EntityKind } from "./kinds";

/**
 * Typed relationship predicates (Addendum V2 §7).
 * - basis "source": a stored edge must cite a source reference.
 * - basis "source_or_editorial": a source reference or a recorded editorial review.
 * - basis "structural": derived from domain data (never stored as a separate claim).
 */
export type Basis = "source" | "source_or_editorial" | "structural";

export interface PredicateDefinition {
  label: { ar: string; en: string };
  inverse: { ar: string; en: string };
  subjects: readonly EntityKind[] | "*";
  objects: readonly EntityKind[] | "*";
  basis: Basis;
  symmetric?: boolean;
}

const TEXTS: EntityKind[] = ["article", "tafsir-entry", "hadith", "fatwa", "book", "book-edition"];

export const PREDICATES = {
  explains: {
    label: { ar: "يفسّر", en: "explains" },
    inverse: { ar: "مفسَّر في", en: "explained by" },
    subjects: ["tafsir-entry", "article", "hadith"],
    objects: ["ayah", "hadith", "article"],
    basis: "source_or_editorial",
  },
  references: {
    label: { ar: "يُحيل إلى", en: "references" },
    inverse: { ar: "مُحال إليه من", en: "referenced by" },
    subjects: "*",
    objects: "*",
    basis: "source_or_editorial",
  },
  narrated_by: {
    label: { ar: "رواه", en: "narrated by" },
    inverse: { ar: "روى", en: "narrated" },
    subjects: ["hadith"],
    objects: ["person"],
    basis: "source",
  },
  authored_by: {
    label: { ar: "من تأليف", en: "authored by" },
    inverse: { ar: "ألّف", en: "author of" },
    subjects: ["book", "article", "tafsir-work", "fatwa", "book-edition"],
    objects: ["person"],
    basis: "source_or_editorial",
  },
  translated_from: {
    label: { ar: "مترجم عن", en: "translated from" },
    inverse: { ar: "تُرجم إلى", en: "translated into" },
    subjects: ["quran-edition", "book-edition", "article"],
    objects: ["quran-edition", "book-edition", "article"],
    basis: "source",
  },
  related_to: {
    label: { ar: "مرتبط بـ", en: "related to" },
    inverse: { ar: "مرتبط بـ", en: "related to" },
    subjects: "*",
    objects: "*",
    basis: "source_or_editorial",
    symmetric: true,
  },
  discusses: {
    label: { ar: "يتناول", en: "discusses" },
    inverse: { ar: "تناوله", en: "discussed in" },
    subjects: [...TEXTS, "fiqh-issue", "lesson"],
    objects: "*",
    basis: "source_or_editorial",
  },
  belongs_to: {
    label: { ar: "ينتمي إلى", en: "belongs to" },
    inverse: { ar: "يضم", en: "includes" },
    subjects: ["recitation", "article", "fiqh-issue", "supplication", "course", "hadith"],
    objects: ["reciter", "riwayah", "topic"],
    basis: "structural",
  },
  part_of: {
    label: { ar: "جزء من", en: "part of" },
    inverse: { ar: "يحتوي", en: "contains" },
    subjects: ["ayah", "tafsir-entry", "hadith", "lesson", "book-edition"],
    objects: ["surah", "tafsir-work", "hadith-collection", "course", "book"],
    basis: "structural",
  },
  cites: {
    label: { ar: "يستشهد بـ", en: "cites" },
    inverse: { ar: "مستشهَد به في", en: "cited by" },
    subjects: [...TEXTS, "tafsir-work"],
    objects: "*",
    basis: "source",
  },
  contrasts_with: {
    label: { ar: "يخالف", en: "contrasts with" },
    inverse: { ar: "يخالف", en: "contrasts with" },
    subjects: ["article", "fatwa", "fiqh-issue", "tafsir-entry"],
    objects: ["article", "fatwa", "fiqh-issue", "tafsir-entry"],
    basis: "source_or_editorial",
    symmetric: true,
  },
  has_variant: {
    label: { ar: "له رواية أخرى", en: "has variant" },
    inverse: { ar: "رواية أخرى لـ", en: "variant of" },
    subjects: ["hadith"],
    objects: ["hadith"],
    basis: "source",
  },
  has_commentary: {
    label: { ar: "له شرح", en: "has commentary" },
    inverse: { ar: "شرحٌ لـ", en: "commentary on" },
    subjects: ["hadith", "ayah", "book"],
    objects: ["article", "tafsir-entry", "book"],
    basis: "source",
  },
  associated_with_event: {
    label: { ar: "مرتبط بحدث", en: "associated with event" },
    inverse: { ar: "حدث مرتبط بـ", en: "event associated with" },
    subjects: "*",
    objects: ["event"],
    basis: "source_or_editorial",
  },
} as const satisfies Record<string, PredicateDefinition>;

export type Predicate = keyof typeof PREDICATES;
export const PREDICATE_IDS = Object.keys(PREDICATES) as Predicate[];
export const isPredicate = (p: string): p is Predicate => p in PREDICATES;

export interface ProposedRelationship {
  subjectId: string;
  predicate: string;
  objectId: string;
  /** How the claim is supported. */
  basis: "source" | "editorial";
  referenceId?: number | null;
  reviewId?: number | null;
}

/** Validates a relationship before it may be stored. Returns a list of problems (empty = valid). */
export function validateRelationship(r: ProposedRelationship): string[] {
  const errors: string[] = [];
  if (!isPredicate(r.predicate)) return [`unknown predicate "${r.predicate}"`];
  const def: PredicateDefinition = PREDICATES[r.predicate];
  const s = kindOf(r.subjectId);
  const o = kindOf(r.objectId);
  if (!s) errors.push(`invalid subject id "${r.subjectId}"`);
  if (!o) errors.push(`invalid object id "${r.objectId}"`);
  if (r.subjectId === r.objectId) errors.push("an entity cannot be related to itself");
  if (s && def.subjects !== "*" && !def.subjects.includes(s))
    errors.push(`"${r.predicate}" does not accept subject kind "${s}"`);
  if (o && def.objects !== "*" && !def.objects.includes(o))
    errors.push(`"${r.predicate}" does not accept object kind "${o}"`);
  if (def.basis === "structural")
    errors.push(`"${r.predicate}" is structural: it is derived from domain data, not stored as a claim`);
  if (def.basis === "source" && r.basis !== "source")
    errors.push(`"${r.predicate}" requires a source reference`);
  if (r.basis === "source" && !r.referenceId) errors.push('basis "source" needs a reference id');
  if (r.basis === "editorial" && !r.reviewId) errors.push('basis "editorial" needs an editorial review id');
  return errors;
}
