-- Search platform additions (Addendum V2 §6).
-- name_search: trigram index over entity names (Arabic, English, transliterations) for
-- suggestions and typo-tolerant lookup. Stores normalized copies only.
CREATE VIRTUAL TABLE name_search USING fts5(
  entity_id UNINDEXED,
  kind UNINDEXED,
  name,
  tokenize = 'trigram'
);

-- Aggregated, anonymous search statistics: normalized query text and daily counts only
-- (no user, IP or session). Retention policy: see architecture/search-engine.md.
CREATE TABLE search_stats (
  day           TEXT NOT NULL,
  scope         TEXT NOT NULL,
  query         TEXT NOT NULL,
  searches      INTEGER NOT NULL DEFAULT 0,
  zero_results  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, scope, query)
) WITHOUT ROWID;
