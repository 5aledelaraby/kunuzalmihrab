-- MIHRAB core schema: languages, provenance, people/permissions, content engine,
-- editorial workflow, knowledge-graph relationships and audit trail.
-- Conventions: timestamps are ISO-8601 UTC text; soft deletion uses deleted_at.

CREATE TABLE languages (
  code         TEXT PRIMARY KEY,                       -- BCP-47 base, e.g. 'ar'
  name_native  TEXT NOT NULL,
  dir          TEXT NOT NULL CHECK (dir IN ('rtl', 'ltr')),
  enabled      INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1))
);

-- Every imported or authored religious record points to one or more sources.
CREATE TABLE sources (
  id              TEXT PRIMARY KEY,                    -- kebab-case slug
  kind            TEXT NOT NULL CHECK (kind IN ('api', 'dataset', 'book', 'website', 'institution')),
  title           TEXT NOT NULL,
  title_ar        TEXT,
  author          TEXT,
  publisher       TEXT,
  edition         TEXT,
  url             TEXT,
  docs_url        TEXT,
  terms_url       TEXT,
  retrieved_at    TEXT NOT NULL,
  verified_at     TEXT,
  reviewer        TEXT,
  license_status  TEXT NOT NULL CHECK (license_status IN ('verified', 'pending', 'restricted', 'unknown')),
  license_note    TEXT NOT NULL,
  attribution     TEXT,
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Record of every data import, for provenance and rollback decisions.
CREATE TABLE import_runs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  dataset       TEXT NOT NULL,
  manifest_sha  TEXT NOT NULL,
  generated_at  TEXT NOT NULL,
  records       INTEGER NOT NULL,
  imported_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  notes         TEXT
);

-- People and role-based access control (authentication lands with the admin app).
CREATE TABLE users (
  id            TEXT PRIMARY KEY,                      -- opaque id
  email         TEXT UNIQUE,
  display_name  TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at    TEXT
);
CREATE TABLE roles (
  id    TEXT PRIMARY KEY,
  name  TEXT NOT NULL
);
CREATE TABLE permissions (
  id           TEXT PRIMARY KEY,
  description  TEXT NOT NULL
);
CREATE TABLE role_permissions (
  role_id        TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id  TEXT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
) WITHOUT ROWID;
CREATE TABLE user_roles (
  user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id  TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
) WITHOUT ROWID;

-- Knowledge taxonomy (mirrors packages/content/data/taxonomy.json).
CREATE TABLE topics (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  path       TEXT NOT NULL UNIQUE,                     -- e.g. 'fiqh/salah'
  parent_id  INTEGER REFERENCES topics(id),
  name_ar    TEXT NOT NULL,
  name_en    TEXT NOT NULL,
  status     TEXT NOT NULL CHECK (status IN ('live', 'in_progress', 'planned'))
);

-- Content engine: one row per article/entry per language; bodies live in versions.
CREATE TABLE content_items (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  type                TEXT NOT NULL,                   -- 'article', 'definition', 'biography', 'fiqh_issue', ...
  slug                TEXT NOT NULL,
  language            TEXT NOT NULL REFERENCES languages(code),
  topic_id            INTEGER REFERENCES topics(id),
  status              TEXT NOT NULL DEFAULT 'draft' CHECK (status IN
                        ('draft', 'imported', 'awaiting_verification', 'reviewed', 'approved', 'published', 'corrected', 'deprecated')),
  nature              TEXT NOT NULL CHECK (nature IN ('verified_reference', 'editorial_explanation', 'ai_assisted_discovery')),
  current_version_id  INTEGER,
  translation_of      INTEGER REFERENCES content_items(id),
  translation_source  TEXT,                            -- who translated, and how (human / machine draft)
  created_by          TEXT REFERENCES users(id),
  created_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  published_at        TEXT,
  deleted_at          TEXT,
  UNIQUE (type, language, slug)
);
CREATE INDEX content_items_topic ON content_items(topic_id, status);

CREATE TABLE content_versions (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  content_item_id  INTEGER NOT NULL REFERENCES content_items(id),
  version          INTEGER NOT NULL,
  title            TEXT NOT NULL,
  summary          TEXT,
  body             TEXT NOT NULL,
  body_format      TEXT NOT NULL DEFAULT 'markdown' CHECK (body_format IN ('markdown')),
  change_note      TEXT,
  author_id        TEXT REFERENCES users(id),
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (content_item_id, version)
);

-- Exact source references for a content item (volume/page/chapter/hadith/verse).
CREATE TABLE content_sources (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  content_item_id  INTEGER NOT NULL REFERENCES content_items(id),
  source_id        TEXT NOT NULL REFERENCES sources(id),
  volume           TEXT,
  page             TEXT,
  chapter          TEXT,
  hadith_ref       TEXT,
  verse_ref        TEXT,
  note             TEXT
);
CREATE INDEX content_sources_item ON content_sources(content_item_id);

CREATE TABLE editorial_reviews (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  content_item_id  INTEGER NOT NULL REFERENCES content_items(id),
  version_id       INTEGER REFERENCES content_versions(id),
  reviewer_id      TEXT NOT NULL REFERENCES users(id),
  from_status      TEXT NOT NULL,
  to_status        TEXT NOT NULL,
  decision         TEXT NOT NULL CHECK (decision IN ('verify_source', 'approve', 'request_changes', 'reject', 'publish', 'correct', 'deprecate')),
  comment          TEXT,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Knowledge graph edges. Each edge must cite where the relationship comes from.
CREATE TABLE entity_relationships (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_type TEXT NOT NULL,                          -- 'ayah', 'hadith', 'scholar', 'topic', ...
  subject_id   TEXT NOT NULL,
  predicate    TEXT NOT NULL,                          -- 'explains', 'related_to', 'narrated_by', ...
  object_type  TEXT NOT NULL,
  object_id    TEXT NOT NULL,
  source_id    TEXT NOT NULL REFERENCES sources(id),
  status       TEXT NOT NULL DEFAULT 'awaiting_verification',
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (subject_type, subject_id, predicate, object_type, object_id)
);
CREATE INDEX entity_relationships_object ON entity_relationships(object_type, object_id);

-- Append-only audit trail for high-impact changes.
CREATE TABLE audit_events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  occurred_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  actor_id     TEXT,
  action       TEXT NOT NULL,
  entity_type  TEXT NOT NULL,
  entity_id    TEXT NOT NULL,
  request_id   TEXT,
  detail       TEXT                                    -- JSON
);
CREATE INDEX audit_events_entity ON audit_events(entity_type, entity_id);
CREATE TRIGGER audit_events_no_update BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT, 'audit_events is append-only'); END;
CREATE TRIGGER audit_events_no_delete BEFORE DELETE ON audit_events BEGIN SELECT RAISE(ABORT, 'audit_events is append-only'); END;

INSERT INTO languages (code, name_native, dir, enabled) VALUES
  ('ar', 'العربية', 'rtl', 1), ('en', 'English', 'ltr', 1),
  ('id', 'Bahasa Indonesia', 'ltr', 0), ('ur', 'اردو', 'rtl', 0), ('tr', 'Türkçe', 'ltr', 0),
  ('fr', 'Français', 'ltr', 0), ('es', 'Español', 'ltr', 0), ('ms', 'Bahasa Melayu', 'ltr', 0), ('bn', 'বাংলা', 'ltr', 0);

-- Role catalogue from the product brief (§12). The role → permission mapping is
-- intentionally NOT seeded: it is a policy decision awaiting the owner's approval
-- (docs/editorial-policy.md, "Proposed role permissions").
INSERT INTO roles (id, name) VALUES
  ('author', 'Content author'), ('reviewer', 'Reviewer'), ('editor', 'Editor'),
  ('admin', 'Administrator'), ('operator', 'Technical operator');
INSERT INTO permissions (id, description) VALUES
  ('content.create', 'Create drafts'), ('content.edit', 'Edit drafts'), ('content.submit', 'Submit for verification'),
  ('content.review', 'Review and verify sources'), ('content.approve', 'Approve reviewed content'),
  ('content.publish', 'Publish approved content'), ('content.deprecate', 'Deprecate published content'),
  ('sources.manage', 'Manage sources and licence status'), ('data.import', 'Run data imports'),
  ('users.manage', 'Manage users'), ('roles.manage', 'Manage roles'), ('audit.read', 'Read audit logs'),
  ('system.operate', 'Operate infrastructure');
