import {
  approvalGate,
  canTransition,
  DEFAULT_REQUIREMENTS,
  publishGate,
  validateDecision,
  type ActorType,
  type Discipline,
  type OwnerApprovalSubject,
  type ReviewTrack,
  type ContentNature,
  type ContentType,
  type Decision,
  type EditorialState,
  type GateResult,
  type PublishCandidate,
} from "@mihrab/editorial";
import { entityId } from "@mihrab/knowledge-core";
import { chainedInserts } from "./chained";
import { NotFoundError, type SqlDatabase } from "./sql";

export interface Actor {
  id: string;
  type: ActorType;
  role?: string;
}

export class EditorialError extends Error {
  constructor(
    message: string,
    readonly blockers: string[] = [],
  ) {
    super(message);
    this.name = "EditorialError";
  }
}

export interface DecisionOptions {
  comment?: string;
  /** Required for review / approve / reject decisions. */
  track?: ReviewTrack;
  /** The reviewer's active credential for that track. */
  credentialId?: number;
}

const TO_DECISION: Partial<Record<EditorialState, Decision>> = {
  unverified: "submit",
  under_review: "assign",
  reviewed: "review",
  approved: "approve",
  published: "publish",
  corrected: "correct",
  archived: "archive",
  deprecated: "deprecate",
  draft: "request_changes",
};

/**
 * Editorial workflow on the database. Every transition is validated (allowed path,
 * human-only decisions, separation of duties, review requirements) and recorded as an
 * immutable editorial decision in the same batch as the status change.
 */
export class EditorialRepository {
  constructor(private readonly db: SqlDatabase) {}

  async createItem(input: {
    type: ContentType;
    slug: string;
    language: string;
    nature: ContentNature;
    title: string;
    body: string;
    fields?: Record<string, unknown>;
    author: Actor;
  }): Promise<{ id: number; entityId: string }> {
    const eid = entityId("article", `${input.language}/${input.slug}`);
    const fieldsJson = JSON.stringify(input.fields ?? {});
    await this.db.batch([
      this.db
        .prepare("INSERT INTO entities (id, kind, label_ar, label_en) VALUES (?, 'article', ?, ?)")
        .bind(eid, input.title, input.title),
      this.db
        .prepare(
          "INSERT INTO content_items (entity_id, type, slug, language, nature, author_id, current_version) VALUES (?, ?, ?, ?, ?, ?, 1)",
        )
        .bind(eid, input.type, input.slug, input.language, input.nature, input.author.id),
      this.db
        .prepare(
          "INSERT INTO content_versions (content_item_id, version, title, body, fields, author_id, actor_type) VALUES ((SELECT id FROM content_items WHERE entity_id = ?), 1, ?, ?, ?, ?, ?)",
        )
        .bind(eid, input.title, input.body, fieldsJson, input.author.id, input.author.type),
    ]);
    const row = await this.db
      .prepare("SELECT id FROM content_items WHERE entity_id = ?")
      .bind(eid)
      .first<{ id: number }>();
    if (!row) throw new Error("content item was not created");
    return { id: row.id, entityId: eid };
  }

  /** New immutable version; earlier versions stay available for diff and rollback. */
  async addVersion(
    itemId: number,
    input: {
      title: string;
      body: string;
      fields?: Record<string, unknown>;
      changeNote: string;
      author: Actor;
    },
  ): Promise<number> {
    const item = await this.item(itemId);
    const next = (item.currentVersion ?? 0) + 1;
    await this.db.batch([
      this.db
        .prepare(
          "INSERT INTO content_versions (content_item_id, version, title, body, fields, change_note, author_id, actor_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(
          itemId,
          next,
          input.title,
          input.body,
          JSON.stringify(input.fields ?? {}),
          input.changeNote,
          input.author.id,
          input.author.type,
        ),
      this.db
        .prepare(
          "UPDATE content_items SET current_version = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
        )
        .bind(next, itemId),
    ]);
    return next;
  }

  async recordCheck(
    itemId: number,
    check: string,
    result: "passed" | "failed",
    detail?: string,
  ): Promise<void> {
    const item = await this.item(itemId);
    await this.db
      .prepare(
        "INSERT INTO content_checks (content_item_id, version, check_name, result, detail) VALUES (?, ?, ?, ?, ?)",
      )
      .bind(itemId, item.currentVersion ?? 1, check, result, detail ?? null)
      .run();
  }

  async assign(itemId: number, reviewerId: string, assignedBy: Actor, roleRequired?: string): Promise<void> {
    await this.item(itemId);
    await this.db
      .prepare(
        "INSERT INTO review_assignments (content_item_id, reviewer_id, role_required, assigned_by) VALUES (?, ?, ?, ?)",
      )
      .bind(itemId, reviewerId, roleRequired ?? null, assignedBy.id)
      .run();
  }

  /** Editorial queue: open items in a state, oldest first. */
  async queue(
    state: EditorialState,
    limit = 50,
  ): Promise<{ id: number; entityId: string; type: string; updatedAt: string }[]> {
    const { results } = await this.db
      .prepare(
        "SELECT id, entity_id AS entityId, type, updated_at AS updatedAt FROM content_items WHERE status = ? ORDER BY updated_at, id LIMIT ?",
      )
      .bind(state, limit)
      .all<{ id: number; entityId: string; type: string; updatedAt: string }>();
    return results;
  }

  private async item(id: number) {
    const row = await this.db
      .prepare(
        "SELECT id, entity_id AS entityId, type, status, author_id AS authorId, current_version AS currentVersion FROM content_items WHERE id = ?",
      )
      .bind(id)
      .first<{
        id: number;
        entityId: string;
        type: ContentType;
        status: EditorialState;
        authorId: string;
        currentVersion: number | null;
      }>();
    if (!row) throw new NotFoundError(`content item ${id} not found`);
    return row;
  }

  /** Gather what the gates need from the database. */
  async candidate(itemId: number): Promise<PublishCandidate> {
    const item = await this.item(itemId);
    const version = await this.db
      .prepare("SELECT fields FROM content_versions WHERE content_item_id = ? AND version = ?")
      .bind(itemId, item.currentVersion ?? 1)
      .first<{ fields: string }>();
    const fields = JSON.parse(version?.fields ?? "{}") as Record<string, unknown>;
    const refs = await this.db
      .prepare(
        "SELECT r.role, s.authority AS sourceAuthority, s.license_status AS licenseStatus FROM entity_references r JOIN sources s ON s.id = r.source_id WHERE r.entity_id = ?",
      )
      .bind(item.entityId)
      .all<PublishCandidate["references"][number]>();
    const checks = await this.db
      .prepare(
        "SELECT check_name AS name, result FROM content_checks WHERE content_item_id = ? AND version = ?",
      )
      .bind(itemId, item.currentVersion ?? 1)
      .all<{ name: string; result: "passed" | "failed" }>();
    const decisions = await this.db
      .prepare(
        `SELECT r.actor_id AS actorId, r.actor_type AS actorType, r.decision, r.track, c.discipline,
                CASE WHEN r.credential_id IS NULL THEN NULL WHEN c.revoked_at IS NULL THEN 1 ELSE 0 END AS active
           FROM editorial_reviews r LEFT JOIN reviewer_credentials c ON c.id = r.credential_id
          WHERE r.content_item_id = ? AND r.version = ? ORDER BY r.id`,
      )
      .bind(itemId, item.currentVersion ?? 1)
      .all<{
        actorId: string;
        actorType: ActorType;
        decision: Decision;
        track: ReviewTrack | null;
        discipline: Discipline | null;
        active: number | null;
      }>();
    const present = Object.entries(fields)
      .filter(([, v]) => v !== null && v !== undefined && v !== "")
      .map(([k]) => k);
    if (refs.results.length > 0) present.push("references");
    return {
      type: item.type,
      state: item.status,
      authorId: item.authorId,
      presentFields: present,
      references: refs.results,
      checks: Object.fromEntries(checks.results.map((c) => [c.name, c.result])),
      decisions: decisions.results.map((d) => ({
        actorId: d.actorId,
        actorType: d.actorType,
        decision: d.decision,
        track: d.track,
        discipline: d.discipline,
        credentialActive: d.active === null ? undefined : d.active === 1,
      })),
    };
  }

  /** Move an item to a new state, enforcing every rule, and record the decision immutably. */
  async transition(
    itemId: number,
    to: EditorialState,
    actor: Actor,
    opts: DecisionOptions = {},
  ): Promise<GateResult | null> {
    const item = await this.item(itemId);
    if (to === "approved")
      throw new EditorialError(
        "approval is recorded per track with approve(); the item moves to approved when every track is satisfied",
      );
    if (!canTransition(item.status, to))
      throw new EditorialError(`transition ${item.status} → ${to} is not allowed`);
    const decision = TO_DECISION[to];
    if (!decision) throw new EditorialError(`no decision maps to state ${to}`);
    const invalid = validateDecision({ actorId: actor.id, actorType: actor.type, decision });
    if (invalid) throw new EditorialError(invalid);
    if (decision === "review" && (!opts.track || opts.credentialId === undefined))
      throw new EditorialError("a review decision names its track and the reviewer's credential");
    let gate: GateResult | null = null;
    if (to === "published") {
      gate = publishGate(await this.candidate(itemId));
      if (!gate.ok) throw new EditorialError("publication requirements are not met", gate.blockers);
    }
    await this.record(item, actor, decision, to, opts);
    return gate;
  }

  /**
   * Record an editorial or scholarly approval of the current version. The item moves to
   * "approved" only when every track is satisfied; until then the approval is recorded
   * and the remaining blockers are returned.
   */
  async approve(
    itemId: number,
    actor: Actor,
    opts: DecisionOptions & { track: ReviewTrack; credentialId: number },
  ): Promise<GateResult & { approved: boolean }> {
    const item = await this.item(itemId);
    if (item.status !== "reviewed")
      throw new EditorialError(`approval needs the item in "reviewed" (is "${item.status}")`);
    const invalid = validateDecision({ actorId: actor.id, actorType: actor.type, decision: "approve" });
    if (invalid) throw new EditorialError(invalid);
    if (actor.id === item.authorId)
      throw new EditorialError("separation of duties: the author cannot approve their own item");
    const cred = await this.db
      .prepare(
        "SELECT track, discipline, revoked_at AS revokedAt FROM reviewer_credentials WHERE id = ? AND reviewer_id = ?",
      )
      .bind(opts.credentialId, actor.id)
      .first<{ track: ReviewTrack; discipline: Discipline | null; revokedAt: string | null }>();
    if (!cred || cred.track !== opts.track || cred.revokedAt)
      throw new EditorialError(`the reviewer holds no active ${opts.track} credential with that id`);
    const c = await this.candidate(itemId);
    const req = DEFAULT_REQUIREMENTS[c.type];
    // Content requirements first: an approval is not recorded on an incomplete item.
    const content = approvalGate(c, { ...req, requiredEditorialApprovals: 0, requiredScholarlyApprovals: 0 });
    if (!content.ok) throw new EditorialError("approval requirements are not met", content.blockers);
    const gate = approvalGate({
      ...c,
      decisions: [
        ...c.decisions,
        {
          actorId: actor.id,
          actorType: actor.type,
          decision: "approve",
          track: opts.track,
          discipline: cred.discipline,
          credentialActive: true,
        },
      ],
    });
    await this.record(item, actor, "approve", gate.ok ? "approved" : "reviewed", opts);
    return { ...gate, approved: gate.ok };
  }

  private async record(
    item: Awaited<ReturnType<EditorialRepository["item"]>>,
    actor: Actor,
    decision: Decision,
    to: EditorialState,
    opts: DecisionOptions,
  ): Promise<void> {
    const stamp =
      to === "published"
        ? ", published_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')"
        : to === "archived"
          ? ", archived_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')"
          : "";
    const chained = await chainedInserts(this.db, [
      {
        table: "editorial_reviews",
        row: {
          content_item_id: item.id,
          version: item.currentVersion ?? 1,
          actor_id: actor.id,
          actor_type: actor.type,
          actor_role: actor.role ?? null,
          decision,
          from_status: item.status,
          to_status: to,
          comment: opts.comment ?? null,
          track: opts.track ?? null,
          credential_id: opts.credentialId ?? null,
        },
      },
      {
        table: "audit_events",
        row: {
          actor_id: actor.id,
          action: `editorial.${decision}`,
          entity_type: "content_item",
          entity_id: String(item.id),
          detail: JSON.stringify({ from: item.status, to, actorType: actor.type, track: opts.track ?? null }),
        },
      },
    ]);
    const statements = [chained[0]!];
    if (to !== item.status)
      statements.push(
        this.db
          .prepare(
            `UPDATE content_items SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')${stamp} WHERE id = ?`,
          )
          .bind(to, item.id),
      );
    statements.push(chained[1]!);
    await this.db.batch(statements);
  }
}

/**
 * Reviewers, their credentials, and the owner's approvals. Recording a credential is an
 * administrative act (the evidence was checked by someone other than the reviewer); it is
 * not itself a religious judgement.
 */
export class ReviewerRegistry {
  constructor(private readonly db: SqlDatabase) {}

  async register(id: string, displayName: string, opts: { projectOwner?: boolean } = {}): Promise<void> {
    await this.db
      .prepare("INSERT INTO reviewers (id, display_name, is_project_owner) VALUES (?, ?, ?)")
      .bind(id, displayName, opts.projectOwner ? 1 : 0)
      .run();
  }

  async addCredential(input: {
    reviewerId: string;
    track: ReviewTrack;
    discipline?: Discipline;
    credential: string;
    evidenceRef: string;
    verifiedBy: string;
  }): Promise<number> {
    await this.db
      .prepare(
        "INSERT INTO reviewer_credentials (reviewer_id, track, discipline, credential, evidence_ref, verified_by) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .bind(
        input.reviewerId,
        input.track,
        input.discipline ?? null,
        input.credential,
        input.evidenceRef,
        input.verifiedBy,
      )
      .run();
    const row = await this.db
      .prepare("SELECT MAX(id) AS id FROM reviewer_credentials WHERE reviewer_id = ?")
      .bind(input.reviewerId)
      .first<{ id: number }>();
    return row!.id;
  }

  async revokeCredential(id: number, by: string, reason: string): Promise<void> {
    await this.db
      .prepare(
        "UPDATE reviewer_credentials SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), revoked_by = ?, revoke_reason = ? WHERE id = ?",
      )
      .bind(by, reason, id)
      .run();
  }

  /** The owner's decision on a dataset, licence, policy or deployment. Never a content approval. */
  async recordOwnerApproval(input: {
    ownerId: string;
    subjectType: OwnerApprovalSubject;
    subjectRef: string;
    decision: "approve" | "reject" | "revoke";
    statement: string;
  }): Promise<void> {
    const [stmt] = await chainedInserts(this.db, [
      {
        table: "owner_approvals",
        row: {
          owner_id: input.ownerId,
          subject_type: input.subjectType,
          subject_ref: input.subjectRef,
          decision: input.decision,
          statement: input.statement,
        },
      },
    ]);
    await this.db.batch([stmt!]);
  }
}
