/**
 * Editorial states. Canonical list = Addendum V2 §3, plus "deprecated" retained from the
 * original brief (the addendum extends, never cancels). The original
 * "awaiting_verification" maps to "unverified" (docs/addendum-v2-audit.md, C1).
 */
export const EDITORIAL_STATES = [
  "draft",
  "imported",
  "unverified",
  "under_review",
  "reviewed",
  "approved",
  "published",
  "corrected",
  "archived",
  "deprecated",
] as const;
export type EditorialState = (typeof EDITORIAL_STATES)[number];

/** Legacy names from the first iteration → canonical names. */
export const LEGACY_STATE_MAP: Readonly<Record<string, EditorialState>> = {
  awaiting_verification: "unverified",
};

/**
 * Allowed transitions.
 * PROPOSED — implements the workflow stages of the brief and addendum (submission,
 * review, source verification, correction requests, approval, publication, archiving).
 * Needs the owner's approval before it is treated as policy (docs/editorial-policy.md).
 */
export const TRANSITIONS: Readonly<Record<EditorialState, readonly EditorialState[]>> = {
  draft: ["unverified", "archived"],
  imported: ["unverified", "archived"],
  unverified: ["under_review", "draft", "archived"],
  under_review: ["reviewed", "draft", "unverified"],
  reviewed: ["approved", "under_review"],
  approved: ["published", "under_review"],
  published: ["corrected", "archived", "deprecated"],
  corrected: ["under_review"],
  archived: [],
  deprecated: ["archived"],
};

export const canTransition = (from: EditorialState, to: EditorialState) => TRANSITIONS[from].includes(to);

/** Who performed an editorial action. Only humans can review or approve (Addendum V2 §3). */
export const ACTOR_TYPES = ["human", "automated_check", "ai_assistant"] as const;
export type ActorType = (typeof ACTOR_TYPES)[number];

export const DECISIONS = [
  "submit",
  "assign",
  "verify_source",
  "request_changes",
  "review",
  "approve",
  "reject",
  "publish",
  "correct",
  "archive",
  "deprecate",
] as const;
export type Decision = (typeof DECISIONS)[number];

/** Decisions that only a human may take. */
export const HUMAN_ONLY: ReadonlySet<Decision> = new Set([
  "verify_source",
  "review",
  "approve",
  "reject",
  "publish",
  "correct",
  "archive",
  "deprecate",
]);

/**
 * The two review tracks. The project owner's approval is a third, separate kind of
 * decision (owner_approvals: datasets, licences, policy, deployment) and never counts
 * as either track.
 */
export const REVIEW_TRACKS = ["editorial", "scholarly"] as const;
export type ReviewTrack = (typeof REVIEW_TRACKS)[number];

/** What the project owner approves. Content is deliberately not in this list. */
export const OWNER_APPROVAL_SUBJECTS = [
  "dataset_import",
  "source_licence",
  "policy",
  "deployment",
  "paid_service",
  "irreversible_change",
] as const;
export type OwnerApprovalSubject = (typeof OWNER_APPROVAL_SUBJECTS)[number];

/** Content natures readers see (brief §6). */
export const CONTENT_NATURE = [
  "verified_reference",
  "editorial_explanation",
  "ai_assisted_discovery",
] as const;
export type ContentNature = (typeof CONTENT_NATURE)[number];

/** Standing of a ruling position (brief §5.5). */
export const RULING_STANDING = [
  "consensus",
  "majority",
  "school_position",
  "individual_opinion",
  "contemporary_fatwa",
  "refer_to_scholar",
] as const;
export type RulingStanding = (typeof RULING_STANDING)[number];
