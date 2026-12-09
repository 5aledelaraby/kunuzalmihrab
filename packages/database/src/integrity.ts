/**
 * Independent integrity verification of a database (node-only): run against a fresh
 * seed, a local D1 state file, or an export of production.
 *
 * The database cannot compute SHA-256, so it trusts the checksum written at activation.
 * This verifier recomputes every active edition's checksum from the stored text and
 * compares it with the edition record AND the canonical lock kept in git, checks that
 * every protection trigger is still installed, and that no draft edition holds text.
 */
import type { DatabaseSync } from "node:sqlite";
import { textChecksum, type CanonicalLock } from "@mihrab/quran/node";
import { normalizeArabic } from "@mihrab/search";

/** Triggers whose absence means the database is no longer protected. */
export const PROTECTION_TRIGGERS = [
  // sacred text (0005, 0008)
  "ayah_texts_insert_draft_only",
  "ayah_texts_immutable_update",
  "ayah_texts_immutable_delete",
  "quran_editions_activate",
  "quran_editions_locked",
  "quran_editions_no_delete",
  "quran_editions_insert_draft",
  "ayahs_structure_immutable",
  "surahs_structure_immutable",
  "ayahs_no_delete",
  "surahs_no_delete",
  // identity and history (0001, 0004)
  "audit_events_no_update",
  "audit_events_no_delete",
  "editorial_reviews_no_update",
  "editorial_reviews_no_delete",
  // approvals and workflow (0008)
  "editorial_reviews_chain",
  "editorial_reviews_track_required",
  "editorial_reviews_credential",
  "editorial_reviews_no_self_approval",
  "editorial_reviews_from_current",
  "editorial_reviews_transition",
  "editorial_reviews_quorum",
  "editorial_reviews_publish_licence",
  "content_items_initial_status",
  "content_items_status_needs_decision",
  "content_items_identity_fixed",
  "content_items_version_locked",
  "audit_events_chain",
  "owner_approvals_owner_only",
  "owner_approvals_chain",
  "owner_approvals_no_update",
  "owner_approvals_no_delete",
  "reviewer_credentials_owner_not_scholar",
  "reviewer_credentials_revoke_only",
  "reviewer_credentials_no_delete",
  "reviewers_no_delete",
  "reviewers_owner_fixed",
  "editorial_transitions_fixed_u",
  "editorial_transitions_fixed_d",
  "editorial_transitions_fixed_i",
  "review_requirements_fixed_u",
  "review_requirements_fixed_d",
  "review_requirements_fixed_i",
] as const;

export interface IntegrityIssue {
  severity: "critical" | "warning";
  code: string;
  message: string;
}

export interface EditionVerdict {
  id: string;
  version: number;
  texts: number;
  computed: string;
  recorded: string | null;
  locked: string | null;
}

export function verifyDatabaseIntegrity(
  db: DatabaseSync,
  lock: CanonicalLock | null,
): { ok: boolean; issues: IntegrityIssue[]; editions: EditionVerdict[] } {
  const issues: IntegrityIssue[] = [];
  const installed = new Set(
    (db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger'").all() as { name: string }[]).map(
      (r) => r.name,
    ),
  );
  for (const t of PROTECTION_TRIGGERS)
    if (!installed.has(t))
      issues.push({
        severity: "critical",
        code: "trigger.missing",
        message: `protection trigger ${t} is missing`,
      });

  const editions = db
    .prepare("SELECT id, version, status, text_checksum AS sum FROM quran_editions ORDER BY id")
    .all() as { id: string; version: number; status: string; sum: string | null }[];
  const verdicts: EditionVerdict[] = [];
  const ayahCount = (db.prepare("SELECT COUNT(*) AS n FROM ayahs").get() as { n: number }).n;
  for (const e of editions) {
    const rows = db
      .prepare(
        "SELECT a.surah || ':' || a.ayah AS k, t.text FROM ayah_texts t JOIN ayahs a ON a.id = t.ayah_id WHERE t.edition_id = ? ORDER BY a.surah, a.ayah",
      )
      .all(e.id) as { k: string; text: string }[];
    if (e.status === "draft") {
      if (rows.length > 0)
        issues.push({
          severity: "critical",
          code: "edition.draft-with-text",
          message: `edition ${e.id} is draft but holds ${rows.length} texts (an unfinished import, or an upgrade left it unprotected)`,
        });
      continue;
    }
    if (e.status !== "active") continue;
    const computed = textChecksum(new Map(rows.map((r) => [r.k, r.text])));
    const locked = lock?.editions[e.id];
    const lockedSum = locked && locked.version === e.version ? locked.sha256 : null;
    verdicts.push({
      id: e.id,
      version: e.version,
      texts: rows.length,
      computed,
      recorded: e.sum,
      locked: lockedSum,
    });
    if (rows.length !== ayahCount)
      issues.push({
        severity: "critical",
        code: "edition.count",
        message: `edition ${e.id} has ${rows.length} texts, expected ${ayahCount}`,
      });
    if (computed !== e.sum)
      issues.push({
        severity: "critical",
        code: "edition.checksum-recorded",
        message: `edition ${e.id}: stored text does not match the checksum recorded at activation`,
      });
    if (!lockedSum)
      issues.push({
        severity: "warning",
        code: "edition.not-locked",
        message: `edition ${e.id} v${e.version} is not in the canonical lock`,
      });
    else if (computed !== lockedSum)
      issues.push({
        severity: "critical",
        code: "edition.checksum-lock",
        message: `edition ${e.id}: stored text differs from the canonical lock`,
      });
  }
  issues.push(...derivedIndexIssues(db));
  return { ok: !issues.some((i) => i.severity === "critical"), issues, editions: verdicts };
}

/**
 * Derived data (review 2026-12): the search index holds normalized, lossy copies used only for
 * matching; it is never displayed and can always be rebuilt from the canonical text. This
 * recomputes every index row from ayah_texts, so a stale or tampered index is detected.
 */
export function derivedIndexIssues(db: DatabaseSync): IntegrityIssue[] {
  const issues: IntegrityIssue[] = [];
  const canonical = new Map(
    (
      db.prepare("SELECT ayah_id AS a, edition_id AS e, text FROM ayah_texts").all() as {
        a: number;
        e: string;
        text: string;
      }[]
    ).map((r) => [`${r.a}|${r.e}`, r.text]),
  );
  const rows = db.prepare("SELECT ayah_id AS a, edition_id AS e, content FROM ayah_search").all() as {
    a: number;
    e: string;
    content: string;
  }[];
  let orphan = 0;
  let drift = 0;
  for (const r of rows) {
    const text = canonical.get(`${r.a}|${r.e}`);
    if (text === undefined) orphan++;
    else if (normalizeArabic(text) !== r.content) drift++;
  }
  if (orphan > 0)
    issues.push({
      severity: "critical",
      code: "derived.orphan",
      message: `${orphan} search index rows point to no canonical text`,
    });
  if (drift > 0)
    issues.push({
      severity: "critical",
      code: "derived.drift",
      message: `${drift} search index rows do not match the canonical text they derive from; rebuild the index`,
    });
  return issues;
}
