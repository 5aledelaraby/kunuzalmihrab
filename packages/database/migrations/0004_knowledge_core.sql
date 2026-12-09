-- mihrab:destructive guarded
-- Knowledge Core (Addendum V2 §1, §2, §3, §7).
-- Destructive steps: rebuild of the content tables and replacement of entity_relationships.
-- Safety strategy: every DROP is preceded by a guard that aborts the migration unless the
-- table is empty (no data can be lost). These tables have been empty since 0001.

-- ===== Entity registry: one stable identity per knowledge item =====
CREATE TABLE entity_kinds (
  id          TEXT PRIMARY KEY,
  module      TEXT NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE entities (
  id             TEXT PRIMARY KEY,                   -- '<kind>:<key>', e.g. 'ayah:2:255'
  kind           TEXT NOT NULL REFERENCES entity_kinds(id),
  label_ar       TEXT,
  label_en       TEXT,
  status         TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'superseded', 'withdrawn')),
  superseded_by  TEXT REFERENCES entities(id),
  import_run_id  INTEGER REFERENCES import_runs(id),
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (substr(id, 1, length(kind) + 1) = kind || ':')
);
CREATE INDEX entities_kind ON entities(kind);
-- Identity is permanent: an id is never reused for another kind or deleted.
CREATE TRIGGER entities_identity_fixed BEFORE UPDATE OF id, kind ON entities
BEGIN SELECT RAISE(ABORT, 'entity identity is permanent'); END;

-- ===== Provenance extensions =====
ALTER TABLE sources ADD COLUMN authority TEXT NOT NULL DEFAULT 'unassessed'
  CHECK (authority IN ('authoritative', 'supporting', 'non_authoritative', 'unassessed'));
ALTER TABLE sources ADD COLUMN publication_year INTEGER;
ALTER TABLE sources ADD COLUMN copyright_restrictions TEXT;
ALTER TABLE sources ADD COLUMN attribution_required INTEGER NOT NULL DEFAULT 1 CHECK (attribution_required IN (0, 1));

-- Multiple references per claim; each says whether it is primary, secondary or an editorial summary.
CREATE TABLE entity_references (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_id      TEXT NOT NULL REFERENCES entities(id),
  claim          TEXT,                                -- which statement/field it supports
  source_id      TEXT NOT NULL REFERENCES sources(id),
  role           TEXT NOT NULL CHECK (role IN ('primary', 'secondary', 'editorial_summary')),
  volume         TEXT,
  page           TEXT,
  chapter        TEXT,
  section        TEXT,
  hadith_number  TEXT,
  verse_ref      TEXT CHECK (verse_ref IS NULL OR verse_ref GLOB '[0-9]*:[0-9]*'),
  url            TEXT,
  accessed_at    TEXT,
  note           TEXT,
  import_run_id  INTEGER REFERENCES import_runs(id),
  created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX entity_references_entity ON entity_references(entity_id);
CREATE INDEX entity_references_source ON entity_references(source_id);

-- ===== Import history extensions =====
ALTER TABLE import_runs ADD COLUMN status TEXT NOT NULL DEFAULT 'applied'
  CHECK (status IN ('previewed', 'blocked', 'awaiting_approval', 'applied', 'failed', 'rolled_back'));
ALTER TABLE import_runs ADD COLUMN source_id TEXT REFERENCES sources(id);
ALTER TABLE import_runs ADD COLUMN approved_by TEXT;
ALTER TABLE import_runs ADD COLUMN issue_count INTEGER NOT NULL DEFAULT 0;
CREATE TABLE import_errors (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  import_run_id  INTEGER NOT NULL REFERENCES import_runs(id),
  record_at      INTEGER,
  record_key     TEXT,
  stage          TEXT NOT NULL,
  message        TEXT NOT NULL
);

-- ===== Topics become entities =====
ALTER TABLE topics ADD COLUMN entity_id TEXT REFERENCES entities(id);

-- ===== Editorial v2: rebuild empty content tables with the addendum states =====
CREATE TABLE _migration_guard (n INTEGER NOT NULL CHECK (n = 0));
INSERT INTO _migration_guard SELECT (SELECT COUNT(*) FROM editorial_reviews) + (SELECT COUNT(*) FROM content_sources)
  + (SELECT COUNT(*) FROM content_versions) + (SELECT COUNT(*) FROM content_items) + (SELECT COUNT(*) FROM entity_relationships);
DROP TABLE _migration_guard;

DROP TABLE entity_relationships;
DROP TABLE editorial_reviews;
DROP TABLE content_sources;   -- replaced by entity_references
DROP TABLE content_versions;
DROP TABLE content_items;

CREATE TABLE content_items (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_id           TEXT NOT NULL UNIQUE REFERENCES entities(id),
  type                TEXT NOT NULL CHECK (type IN ('quran_text', 'hadith', 'tafsir', 'fiqh', 'fatwa', 'historical', 'supplication', 'article')),
  slug                TEXT NOT NULL,
  language            TEXT NOT NULL REFERENCES languages(code),
  topic_id            INTEGER REFERENCES topics(id),
  status              TEXT NOT NULL DEFAULT 'draft' CHECK (status IN
                        ('draft', 'imported', 'unverified', 'under_review', 'reviewed', 'approved', 'published', 'corrected', 'archived', 'deprecated')),
  nature              TEXT NOT NULL CHECK (nature IN ('verified_reference', 'editorial_explanation', 'ai_assisted_discovery')),
  author_id           TEXT NOT NULL,
  current_version     INTEGER,
  translation_of      INTEGER REFERENCES content_items(id),
  translation_source  TEXT,
  created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  published_at        TEXT,
  archived_at         TEXT,
  UNIQUE (type, language, slug),
  CHECK (translation_of IS NULL OR translation_source IS NOT NULL)
);
CREATE INDEX content_items_status ON content_items(status, type);

-- Versions are immutable: a change is a new version (reversible by publishing an earlier one).
CREATE TABLE content_versions (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  content_item_id  INTEGER NOT NULL REFERENCES content_items(id),
  version          INTEGER NOT NULL CHECK (version > 0),
  title            TEXT NOT NULL,
  summary          TEXT,
  body             TEXT NOT NULL,
  body_format      TEXT NOT NULL DEFAULT 'markdown' CHECK (body_format IN ('markdown')),
  fields           TEXT NOT NULL DEFAULT '{}',          -- JSON: type-specific fields (issuer, scope, ...)
  change_note      TEXT,
  author_id        TEXT NOT NULL,
  actor_type       TEXT NOT NULL DEFAULT 'human' CHECK (actor_type IN ('human', 'automated_check', 'ai_assistant')),
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (content_item_id, version)
);
CREATE TRIGGER content_versions_immutable_update BEFORE UPDATE ON content_versions
BEGIN SELECT RAISE(ABORT, 'content versions are immutable: add a new version'); END;
CREATE TRIGGER content_versions_immutable_delete BEFORE DELETE ON content_versions
BEGIN SELECT RAISE(ABORT, 'content versions are immutable'); END;

-- Every editorial decision is recorded once and never changed (Addendum V2 §3).
CREATE TABLE editorial_reviews (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  content_item_id  INTEGER NOT NULL REFERENCES content_items(id),
  version          INTEGER,
  actor_id         TEXT NOT NULL,
  actor_type       TEXT NOT NULL CHECK (actor_type IN ('human', 'automated_check', 'ai_assistant')),
  actor_role       TEXT,
  decision         TEXT NOT NULL CHECK (decision IN
                     ('submit', 'assign', 'verify_source', 'request_changes', 'review', 'approve', 'reject', 'publish', 'correct', 'archive', 'deprecate')),
  from_status      TEXT NOT NULL,
  to_status        TEXT NOT NULL,
  comment          TEXT,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  -- Only humans review, verify, approve or publish.
  CHECK (actor_type = 'human' OR decision IN ('submit', 'assign', 'request_changes'))
);
CREATE INDEX editorial_reviews_item ON editorial_reviews(content_item_id);
CREATE TRIGGER editorial_reviews_no_update BEFORE UPDATE ON editorial_reviews
BEGIN SELECT RAISE(ABORT, 'editorial decisions are immutable'); END;
CREATE TRIGGER editorial_reviews_no_delete BEFORE DELETE ON editorial_reviews
BEGIN SELECT RAISE(ABORT, 'editorial decisions are immutable'); END;

-- Results of automated checks per version (structure only — never proof of authenticity).
CREATE TABLE content_checks (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  content_item_id  INTEGER NOT NULL REFERENCES content_items(id),
  version          INTEGER NOT NULL,
  check_name       TEXT NOT NULL,
  result           TEXT NOT NULL CHECK (result IN ('passed', 'failed')),
  detail           TEXT,
  ran_at           TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (content_item_id, version, check_name)
);

CREATE TABLE review_assignments (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  content_item_id  INTEGER NOT NULL REFERENCES content_items(id),
  reviewer_id      TEXT NOT NULL,
  role_required    TEXT,
  assigned_by      TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed', 'withdrawn')),
  assigned_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  completed_at     TEXT,
  UNIQUE (content_item_id, reviewer_id)
);

-- ===== Relationship engine (replaces entity_relationships) =====
CREATE TABLE relationships (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id    TEXT NOT NULL REFERENCES entities(id),
  predicate     TEXT NOT NULL CHECK (predicate IN ('explains', 'references', 'narrated_by', 'authored_by', 'translated_from', 'related_to',
                  'discusses', 'cites', 'contrasts_with', 'has_variant', 'has_commentary', 'associated_with_event')),
  object_id     TEXT NOT NULL REFERENCES entities(id),
  basis         TEXT NOT NULL CHECK (basis IN ('source', 'editorial')),
  reference_id  INTEGER REFERENCES entity_references(id),
  review_id     INTEGER REFERENCES editorial_reviews(id),
  status        TEXT NOT NULL DEFAULT 'unverified' CHECK (status IN ('unverified', 'under_review', 'approved', 'archived')),
  note          TEXT,
  import_run_id INTEGER REFERENCES import_runs(id),
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (subject_id <> object_id),
  CHECK ((basis = 'source' AND reference_id IS NOT NULL) OR (basis = 'editorial' AND review_id IS NOT NULL)),
  UNIQUE (subject_id, predicate, object_id)
);
CREATE INDEX relationships_object ON relationships(object_id, predicate);
