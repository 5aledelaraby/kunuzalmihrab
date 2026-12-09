-- Review 2026-12: approval tracks, workflow integrity and tamper evidence.
-- Additive only (no table is dropped or rewritten).
--
-- 1. Three separate kinds of approval:
--      owner_approvals  — the project owner (datasets, licences, policy, deployment);
--      editorial track  — credentialed editors;
--      scholarly track  — credentialed scholars in a matching discipline.
--    The owner's approval is never an editorial or scholarly approval, and the owner's
--    identity cannot hold a scholarly credential.
-- 2. Content status can only change through a recorded, valid editorial decision.
-- 3. editorial_reviews, audit_events and owner_approvals are hash-chained.
-- 4. Verse and surah structure cannot be deleted; editions are created as drafts.
--
-- The requirement counts and transition table are PROPOSED policy (docs/editorial-policy.md),
-- mirrored from packages/editorial; a test keeps both in step. Changing them needs a migration.

-- ===== People who review, and their credentials =====
CREATE TABLE reviewers (
  id                TEXT PRIMARY KEY,
  display_name      TEXT NOT NULL,
  is_project_owner  INTEGER NOT NULL DEFAULT 0 CHECK (is_project_owner IN (0, 1)),
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE UNIQUE INDEX reviewers_one_owner ON reviewers(is_project_owner) WHERE is_project_owner = 1;
CREATE TRIGGER reviewers_no_delete BEFORE DELETE ON reviewers
BEGIN SELECT RAISE(ABORT, 'reviewers are never deleted'); END;
CREATE TRIGGER reviewers_owner_fixed BEFORE UPDATE OF is_project_owner, id ON reviewers
WHEN new.is_project_owner IS NOT old.is_project_owner OR new.id IS NOT old.id
BEGIN SELECT RAISE(ABORT, 'ownership and reviewer ids cannot be changed in place'); END;

CREATE TABLE reviewer_credentials (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reviewer_id   TEXT NOT NULL REFERENCES reviewers(id),
  track         TEXT NOT NULL CHECK (track IN ('editorial', 'scholarly')),
  discipline    TEXT CHECK (discipline IN ('quran', 'tafsir', 'hadith', 'fiqh', 'aqidah', 'seerah_history', 'arabic_language')),
  credential    TEXT NOT NULL,            -- what was presented (ijazah, degree, appointment), as stated by the evidence
  evidence_ref  TEXT NOT NULL,            -- where the evidence is kept
  verified_by   TEXT NOT NULL REFERENCES reviewers(id),
  verified_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  revoked_at    TEXT,
  revoked_by    TEXT REFERENCES reviewers(id),
  revoke_reason TEXT,
  CHECK (verified_by <> reviewer_id),
  CHECK ((track = 'scholarly' AND discipline IS NOT NULL) OR (track = 'editorial' AND discipline IS NULL)),
  CHECK ((revoked_at IS NULL) = (revoked_by IS NULL))
);
CREATE INDEX reviewer_credentials_reviewer ON reviewer_credentials(reviewer_id, track);
CREATE TRIGGER reviewer_credentials_owner_not_scholar BEFORE INSERT ON reviewer_credentials
WHEN new.track = 'scholarly' AND (SELECT is_project_owner FROM reviewers WHERE id = new.reviewer_id) = 1
BEGIN SELECT RAISE(ABORT, 'the project owner''s approval is not a scholarly approval: the owner cannot hold a scholarly credential'); END;
CREATE TRIGGER reviewer_credentials_revoke_only BEFORE UPDATE ON reviewer_credentials
WHEN old.revoked_at IS NOT NULL OR new.revoked_at IS NULL
  OR new.reviewer_id IS NOT old.reviewer_id OR new.track IS NOT old.track OR new.discipline IS NOT old.discipline
  OR new.credential IS NOT old.credential OR new.evidence_ref IS NOT old.evidence_ref
  OR new.verified_by IS NOT old.verified_by OR new.verified_at IS NOT old.verified_at
BEGIN SELECT RAISE(ABORT, 'a credential can only be revoked, once'); END;
CREATE TRIGGER reviewer_credentials_no_delete BEFORE DELETE ON reviewer_credentials
BEGIN SELECT RAISE(ABORT, 'credentials are never deleted; revoke instead'); END;

-- ===== Owner approvals (never content approvals) =====
CREATE TABLE owner_approvals (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id      TEXT NOT NULL REFERENCES reviewers(id),
  subject_type  TEXT NOT NULL CHECK (subject_type IN
                  ('dataset_import', 'source_licence', 'policy', 'deployment', 'paid_service', 'irreversible_change')),
  subject_ref   TEXT NOT NULL,
  decision      TEXT NOT NULL CHECK (decision IN ('approve', 'reject', 'revoke')),
  statement     TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  prev_hash     TEXT,
  row_hash      TEXT NOT NULL CHECK (length(row_hash) = 64)
);
CREATE UNIQUE INDEX owner_approvals_prev_hash ON owner_approvals(prev_hash) WHERE prev_hash IS NOT NULL;
CREATE TRIGGER owner_approvals_owner_only BEFORE INSERT ON owner_approvals
WHEN (SELECT is_project_owner FROM reviewers WHERE id = new.owner_id) IS NOT 1
BEGIN SELECT RAISE(ABORT, 'only the registered project owner can record an owner approval'); END;
CREATE TRIGGER owner_approvals_chain BEFORE INSERT ON owner_approvals
WHEN new.prev_hash IS NOT (SELECT row_hash FROM owner_approvals ORDER BY id DESC LIMIT 1)
BEGIN SELECT RAISE(ABORT, 'owner_approvals: hash chain broken'); END;
CREATE TRIGGER owner_approvals_no_update BEFORE UPDATE ON owner_approvals
BEGIN SELECT RAISE(ABORT, 'owner approvals are immutable'); END;
CREATE TRIGGER owner_approvals_no_delete BEFORE DELETE ON owner_approvals
BEGIN SELECT RAISE(ABORT, 'owner approvals are immutable'); END;

-- ===== Policy tables (PROPOSED values; changed only by migration) =====
CREATE TABLE editorial_transitions (
  from_status TEXT NOT NULL,
  to_status   TEXT NOT NULL,
  PRIMARY KEY (from_status, to_status)
) WITHOUT ROWID;
INSERT INTO editorial_transitions (from_status, to_status) VALUES
  ('draft', 'unverified'), ('draft', 'archived'),
  ('imported', 'unverified'), ('imported', 'archived'),
  ('unverified', 'under_review'), ('unverified', 'draft'), ('unverified', 'archived'),
  ('under_review', 'reviewed'), ('under_review', 'draft'), ('under_review', 'unverified'),
  ('reviewed', 'approved'), ('reviewed', 'under_review'),
  ('approved', 'published'), ('approved', 'under_review'),
  ('published', 'corrected'), ('published', 'archived'), ('published', 'deprecated'),
  ('corrected', 'under_review'),
  ('deprecated', 'archived');

CREATE TABLE review_requirements (
  type           TEXT PRIMARY KEY CHECK (type IN ('quran_text', 'hadith', 'tafsir', 'fiqh', 'fatwa', 'historical', 'supplication', 'article')),
  editorial_min  INTEGER NOT NULL CHECK (editorial_min >= 1),
  scholarly_min  INTEGER NOT NULL CHECK (scholarly_min >= 0)
);
INSERT INTO review_requirements (type, editorial_min, scholarly_min) VALUES
  ('quran_text', 1, 1), ('hadith', 1, 1), ('tafsir', 1, 1), ('fiqh', 1, 1),
  ('fatwa', 1, 1), ('historical', 1, 1), ('supplication', 1, 1), ('article', 1, 1);

CREATE TRIGGER editorial_transitions_fixed_u BEFORE UPDATE ON editorial_transitions BEGIN SELECT RAISE(ABORT, 'policy table: change it with a migration'); END;
CREATE TRIGGER editorial_transitions_fixed_d BEFORE DELETE ON editorial_transitions BEGIN SELECT RAISE(ABORT, 'policy table: change it with a migration'); END;
CREATE TRIGGER editorial_transitions_fixed_i BEFORE INSERT ON editorial_transitions BEGIN SELECT RAISE(ABORT, 'policy table: change it with a migration'); END;
CREATE TRIGGER review_requirements_fixed_u BEFORE UPDATE ON review_requirements BEGIN SELECT RAISE(ABORT, 'policy table: change it with a migration'); END;
CREATE TRIGGER review_requirements_fixed_d BEFORE DELETE ON review_requirements BEGIN SELECT RAISE(ABORT, 'policy table: change it with a migration'); END;
CREATE TRIGGER review_requirements_fixed_i BEFORE INSERT ON review_requirements BEGIN SELECT RAISE(ABORT, 'policy table: change it with a migration'); END;

-- ===== Editorial decisions: track, credential, chain =====
ALTER TABLE editorial_reviews ADD COLUMN track TEXT CHECK (track IS NULL OR track IN ('editorial', 'scholarly'));
ALTER TABLE editorial_reviews ADD COLUMN credential_id INTEGER REFERENCES reviewer_credentials(id);
ALTER TABLE editorial_reviews ADD COLUMN prev_hash TEXT;
ALTER TABLE editorial_reviews ADD COLUMN row_hash TEXT;
CREATE UNIQUE INDEX editorial_reviews_prev_hash ON editorial_reviews(prev_hash) WHERE prev_hash IS NOT NULL;

CREATE TRIGGER editorial_reviews_chain BEFORE INSERT ON editorial_reviews
WHEN new.row_hash IS NULL OR length(new.row_hash) <> 64
  OR new.prev_hash IS NOT (SELECT row_hash FROM editorial_reviews ORDER BY id DESC LIMIT 1)
BEGIN SELECT RAISE(ABORT, 'editorial_reviews: hash chain broken (prev_hash must equal the latest row_hash)'); END;

CREATE TRIGGER editorial_reviews_track_required BEFORE INSERT ON editorial_reviews
WHEN new.decision IN ('review', 'approve', 'reject') AND new.track IS NULL
BEGIN SELECT RAISE(ABORT, 'review, approve and reject decisions must name their track (editorial or scholarly)'); END;

CREATE TRIGGER editorial_reviews_credential BEFORE INSERT ON editorial_reviews
WHEN new.track IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM reviewer_credentials c WHERE c.id = new.credential_id AND c.reviewer_id = new.actor_id
    AND c.track = new.track AND c.revoked_at IS NULL)
BEGIN SELECT RAISE(ABORT, 'the reviewer holds no active credential for this track'); END;

CREATE TRIGGER editorial_reviews_no_self_approval BEFORE INSERT ON editorial_reviews
WHEN new.decision = 'approve' AND new.actor_id = (SELECT author_id FROM content_items WHERE id = new.content_item_id)
BEGIN SELECT RAISE(ABORT, 'separation of duties: the author cannot approve their own item'); END;

CREATE TRIGGER editorial_reviews_from_current BEFORE INSERT ON editorial_reviews
WHEN new.from_status IS NOT (SELECT status FROM content_items WHERE id = new.content_item_id)
BEGIN SELECT RAISE(ABORT, 'a decision must start from the item''s current status'); END;

CREATE TRIGGER editorial_reviews_transition BEFORE INSERT ON editorial_reviews
WHEN new.from_status <> new.to_status AND NOT EXISTS (
  SELECT 1 FROM editorial_transitions t WHERE t.from_status = new.from_status AND t.to_status = new.to_status)
BEGIN SELECT RAISE(ABORT, 'this status transition is not allowed'); END;

-- Entering "approved" or "published" needs the required approvals for the item's CURRENT
-- version, from active credentials, by enough distinct people (one person counts once).
CREATE TRIGGER editorial_reviews_quorum BEFORE INSERT ON editorial_reviews
WHEN new.to_status IN ('approved', 'published') AND new.from_status <> new.to_status AND (
  (SELECT COUNT(*) FROM (
     SELECT r.actor_id FROM editorial_reviews r JOIN reviewer_credentials c ON c.id = r.credential_id AND c.revoked_at IS NULL
      WHERE r.content_item_id = new.content_item_id AND r.version = (SELECT current_version FROM content_items WHERE id = new.content_item_id)
        AND r.decision = 'approve' AND r.track = 'editorial'
     UNION SELECT new.actor_id WHERE new.decision = 'approve' AND new.track = 'editorial'
       AND new.version = (SELECT current_version FROM content_items WHERE id = new.content_item_id)))
    < (SELECT q.editorial_min FROM review_requirements q JOIN content_items i ON i.type = q.type WHERE i.id = new.content_item_id)
  OR (SELECT COUNT(*) FROM (
     SELECT r.actor_id FROM editorial_reviews r JOIN reviewer_credentials c ON c.id = r.credential_id AND c.revoked_at IS NULL
      WHERE r.content_item_id = new.content_item_id AND r.version = (SELECT current_version FROM content_items WHERE id = new.content_item_id)
        AND r.decision = 'approve' AND r.track = 'scholarly'
     UNION SELECT new.actor_id WHERE new.decision = 'approve' AND new.track = 'scholarly'
       AND new.version = (SELECT current_version FROM content_items WHERE id = new.content_item_id)))
    < (SELECT q.scholarly_min FROM review_requirements q JOIN content_items i ON i.type = q.type WHERE i.id = new.content_item_id)
  OR (SELECT COUNT(*) FROM (
     SELECT r.actor_id FROM editorial_reviews r JOIN reviewer_credentials c ON c.id = r.credential_id AND c.revoked_at IS NULL
      WHERE r.content_item_id = new.content_item_id AND r.version = (SELECT current_version FROM content_items WHERE id = new.content_item_id)
        AND r.decision = 'approve' AND r.track IS NOT NULL
     UNION SELECT new.actor_id WHERE new.decision = 'approve' AND new.track IS NOT NULL
       AND new.version = (SELECT current_version FROM content_items WHERE id = new.content_item_id)))
    < (SELECT q.editorial_min + q.scholarly_min FROM review_requirements q JOIN content_items i ON i.type = q.type WHERE i.id = new.content_item_id)
)
BEGIN SELECT RAISE(ABORT, 'approval or publication needs the required editorial and scholarly approvals for the current version'); END;

-- Publication needs every referenced source to have a verified licence.
CREATE TRIGGER editorial_reviews_publish_licence BEFORE INSERT ON editorial_reviews
WHEN new.to_status = 'published' AND new.from_status <> 'published' AND (
  NOT EXISTS (SELECT 1 FROM entity_references er JOIN content_items i ON i.entity_id = er.entity_id WHERE i.id = new.content_item_id)
  OR EXISTS (SELECT 1 FROM entity_references er JOIN content_items i ON i.entity_id = er.entity_id
               JOIN sources s ON s.id = er.source_id WHERE i.id = new.content_item_id AND s.license_status <> 'verified'))
BEGIN SELECT RAISE(ABORT, 'publication needs references whose sources all have a verified licence'); END;

-- ===== Content items: status only through decisions =====
CREATE TRIGGER content_items_initial_status BEFORE INSERT ON content_items
WHEN new.status NOT IN ('draft', 'imported')
BEGIN SELECT RAISE(ABORT, 'content items start as draft or imported'); END;

CREATE TRIGGER content_items_status_needs_decision BEFORE UPDATE OF status ON content_items
WHEN new.status IS NOT old.status AND NOT EXISTS (
  SELECT 1 FROM editorial_reviews r
   WHERE r.id = (SELECT MAX(id) FROM editorial_reviews WHERE content_item_id = old.id)
     AND r.from_status = old.status AND r.to_status = new.status)
BEGIN SELECT RAISE(ABORT, 'a status change needs a recorded editorial decision'); END;

CREATE TRIGGER content_items_identity_fixed BEFORE UPDATE OF type, author_id, entity_id ON content_items
WHEN new.type IS NOT old.type OR new.author_id IS NOT old.author_id OR new.entity_id IS NOT old.entity_id
BEGIN SELECT RAISE(ABORT, 'type, author and identity of a content item are fixed'); END;

-- Approved or published text cannot be swapped for an unreviewed version.
CREATE TRIGGER content_items_version_locked BEFORE UPDATE OF current_version ON content_items
WHEN new.current_version IS NOT old.current_version AND old.status IN ('approved', 'published', 'archived', 'deprecated')
BEGIN SELECT RAISE(ABORT, 'no new version while approved or published: record a correction first'); END;

-- ===== Audit log: chain =====
ALTER TABLE audit_events ADD COLUMN prev_hash TEXT;
ALTER TABLE audit_events ADD COLUMN row_hash TEXT;
CREATE UNIQUE INDEX audit_events_prev_hash ON audit_events(prev_hash) WHERE prev_hash IS NOT NULL;
CREATE TRIGGER audit_events_chain BEFORE INSERT ON audit_events
WHEN new.row_hash IS NULL OR length(new.row_hash) <> 64
  OR new.prev_hash IS NOT (SELECT row_hash FROM audit_events ORDER BY id DESC LIMIT 1)
BEGIN SELECT RAISE(ABORT, 'audit_events: hash chain broken (prev_hash must equal the latest row_hash)'); END;

-- ===== Quran structure =====
CREATE TRIGGER ayahs_no_delete BEFORE DELETE ON ayahs
BEGIN SELECT RAISE(ABORT, 'verse structure cannot be deleted'); END;
CREATE TRIGGER surahs_no_delete BEFORE DELETE ON surahs
BEGIN SELECT RAISE(ABORT, 'surah structure cannot be deleted'); END;
CREATE TRIGGER quran_editions_insert_draft BEFORE INSERT ON quran_editions
WHEN new.status IS NOT 'draft'
BEGIN SELECT RAISE(ABORT, 'a new edition starts as draft; activate it with its checksum after its text is loaded'); END;
