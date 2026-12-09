import {
  DEFAULT_REQUIREMENTS,
  type ContentType,
  type Discipline,
  type ReviewRequirement,
} from "./requirements";
import { HUMAN_ONLY, type ActorType, type Decision, type EditorialState, type ReviewTrack } from "./states";

export interface DecisionRecord {
  actorId: string;
  actorType: ActorType;
  decision: Decision;
  /** Track of a review / approve / reject decision. */
  track?: ReviewTrack | null;
  /** Discipline of the credential the decision was taken under. */
  discipline?: Discipline | null;
  /** The credential is still active (not revoked). */
  credentialActive?: boolean;
}

export interface ReferenceSummary {
  role: "primary" | "secondary" | "editorial_summary";
  sourceAuthority: "authoritative" | "supporting" | "non_authoritative" | "unassessed";
  licenseStatus: "verified" | "pending" | "restricted" | "unknown";
}

export interface PublishCandidate {
  type: ContentType;
  state: EditorialState;
  authorId: string;
  /** Names of fields that are filled in. */
  presentFields: readonly string[];
  references: readonly ReferenceSummary[];
  /** Automated check results by name. */
  checks: Readonly<Record<string, "passed" | "failed" | "not_run">>;
  decisions: readonly DecisionRecord[];
}

export interface GateResult {
  ok: boolean;
  blockers: string[];
  warnings: string[];
  /** Always stated so nobody mistakes a passing check for religious verification. */
  note: string;
}

export const AUTOMATED_CHECK_NOTE =
  "Automated checks confirm structure and consistency only; they do not establish religious authenticity. Human scholarly review is required. The project owner's approval is not a scholarly approval.";

/** Rejects decisions that an actor of this type may not take (e.g. AI or automated approval). */
export function validateDecision(d: DecisionRecord): string | null {
  if (d.actorType !== "human" && HUMAN_ONLY.has(d.decision))
    return `"${d.decision}" can only be taken by a human reviewer (actor type: ${d.actorType})`;
  return null;
}

/**
 * Distinct qualified approvers per track, other than the author (separation of duties).
 * A scholarly approval counts only from an active credential in a required discipline.
 * One person counts once: someone who approved in both tracks counts as scholarly only,
 * so the editorial track then needs somebody else (PROPOSED independence rule).
 */
export function approversByTrack(
  c: Pick<PublishCandidate, "authorId" | "decisions">,
  req: Pick<ReviewRequirement, "scholarlyDisciplines">,
): { editorial: string[]; scholarly: string[] } {
  const ok = (d: DecisionRecord) =>
    d.decision === "approve" &&
    d.actorType === "human" &&
    d.actorId !== c.authorId &&
    d.credentialActive !== false;
  const scholarly = new Set(
    c.decisions
      .filter(
        (d) =>
          ok(d) &&
          d.track === "scholarly" &&
          d.discipline != null &&
          req.scholarlyDisciplines.includes(d.discipline),
      )
      .map((d) => d.actorId),
  );
  const editorial = new Set(
    c.decisions
      .filter((d) => ok(d) && d.track === "editorial" && !scholarly.has(d.actorId))
      .map((d) => d.actorId),
  );
  return { editorial: [...editorial], scholarly: [...scholarly] };
}

/** Can this item move to "approved"? */
export function approvalGate(
  c: PublishCandidate,
  req: ReviewRequirement = DEFAULT_REQUIREMENTS[c.type],
): GateResult {
  const blockers: string[] = [];
  const warnings: string[] = [];
  for (const f of req.requiredFields)
    if (!c.presentFields.includes(f)) blockers.push(`missing required field "${f}"`);
  for (const f of req.recommendedFields)
    if (!c.presentFields.includes(f)) warnings.push(`recommended field "${f}" is missing`);
  for (const ch of req.requiredChecks) {
    const r = c.checks[ch] ?? "not_run";
    if (r !== "passed") blockers.push(`check "${ch}" ${r === "failed" ? "failed" : "has not run"}`);
  }
  for (const [name, r] of Object.entries(c.checks))
    if (r === "failed" && !req.requiredChecks.includes(name)) blockers.push(`check "${name}" failed`);
  if (
    req.requiresAuthoritativePrimary &&
    !c.references.some((r) => r.role === "primary" && r.sourceAuthority === "authoritative")
  )
    blockers.push("a primary reference to an authoritative source is required");
  for (const d of c.decisions) {
    const bad = validateDecision(d);
    if (bad) blockers.push(bad);
  }
  if (c.decisions.some((d) => d.decision === "approve" && d.actorId === c.authorId))
    warnings.push("the author's own approval does not count");
  if (c.decisions.some((d) => d.decision === "approve" && d.actorType === "human" && !d.track))
    warnings.push("an approval without a track (editorial or scholarly) does not count");
  if (c.decisions.some((d) => d.decision === "approve" && d.credentialActive === false))
    warnings.push("an approval under a revoked credential does not count");
  const { editorial, scholarly } = approversByTrack(c, req);
  if (editorial.length < req.requiredEditorialApprovals)
    blockers.push(
      `needs ${req.requiredEditorialApprovals} editorial approval(s) from a credentialed editor other than the author; has ${editorial.length}`,
    );
  if (scholarly.length < req.requiredScholarlyApprovals)
    blockers.push(
      `needs ${req.requiredScholarlyApprovals} scholarly approval(s) from a credentialed reviewer in ${req.scholarlyDisciplines.join(" / ")}; has ${scholarly.length}`,
    );
  return { ok: blockers.length === 0, blockers, warnings, note: AUTOMATED_CHECK_NOTE };
}

/** Can this item be published? Everything in approvalGate, plus state and verified licences. */
export function publishGate(c: PublishCandidate, req?: ReviewRequirement): GateResult {
  const r = approvalGate(c, req);
  if (c.state !== "approved") r.blockers.unshift(`state must be "approved" (is "${c.state}")`);
  if (c.references.length === 0 || c.references.some((x) => x.licenseStatus !== "verified"))
    r.blockers.push("every referenced source must have a verified licence");
  return { ...r, ok: r.blockers.length === 0 };
}
