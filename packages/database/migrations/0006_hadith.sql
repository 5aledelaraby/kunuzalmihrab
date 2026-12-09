-- Hadith domain (Addendum V2 §5). No data yet: tables enforce the model so that the
-- first licensed collection is stored correctly. Original matn, references, chains and
-- gradings are separate records; variants are separate hadiths linked by `has_variant`
-- in `relationships` — narrations are never collapsed into one record.

CREATE TABLE hadith_collections (
  id         TEXT PRIMARY KEY,                       -- slug, e.g. 'bukhari'
  entity_id  TEXT NOT NULL UNIQUE REFERENCES entities(id),
  name_ar    TEXT NOT NULL,
  name_en    TEXT,
  source_id  TEXT NOT NULL REFERENCES sources(id)
);

-- Numbering differs between editions; every hadith number belongs to a named scheme.
CREATE TABLE hadith_numbering_schemes (
  id             TEXT NOT NULL,
  collection_id  TEXT NOT NULL REFERENCES hadith_collections(id),
  description    TEXT NOT NULL,
  source_id      TEXT NOT NULL REFERENCES sources(id),
  PRIMARY KEY (collection_id, id)
);

CREATE TABLE hadiths (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_id      TEXT NOT NULL UNIQUE REFERENCES entities(id),
  collection_id  TEXT NOT NULL REFERENCES hadith_collections(id),
  scheme_id      TEXT NOT NULL,
  number         TEXT NOT NULL,
  book           TEXT,
  chapter        TEXT,
  import_run_id  INTEGER REFERENCES import_runs(id),
  UNIQUE (collection_id, scheme_id, number),
  FOREIGN KEY (collection_id, scheme_id) REFERENCES hadith_numbering_schemes(collection_id, id)
);

CREATE TABLE hadith_matn (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  hadith_id     INTEGER NOT NULL REFERENCES hadiths(id),
  language      TEXT NOT NULL,
  text          TEXT NOT NULL CHECK (length(text) > 0),
  is_original   INTEGER NOT NULL CHECK (is_original IN (0, 1)),
  translator    TEXT,
  reference_id  INTEGER NOT NULL REFERENCES entity_references(id),
  CHECK (is_original = 1 OR translator IS NOT NULL),
  CHECK (is_original = 0 OR language = 'ar')
);
CREATE UNIQUE INDEX hadith_matn_single_original ON hadith_matn(hadith_id) WHERE is_original = 1;
CREATE TRIGGER hadith_matn_immutable BEFORE UPDATE ON hadith_matn
BEGIN SELECT RAISE(ABORT, 'matn is stored as in its source and cannot be edited'); END;

CREATE TABLE isnad_chains (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  hadith_id     INTEGER NOT NULL REFERENCES hadiths(id),
  chain_index   INTEGER NOT NULL CHECK (chain_index > 0),
  reference_id  INTEGER NOT NULL REFERENCES entity_references(id),
  UNIQUE (hadith_id, chain_index)
);

CREATE TABLE isnad_links (
  chain_id            INTEGER NOT NULL REFERENCES isnad_chains(id),
  position            INTEGER NOT NULL CHECK (position > 0),
  narrator_entity_id  TEXT NOT NULL REFERENCES entities(id) CHECK (narrator_entity_id LIKE 'person:%'),
  transmission_term   TEXT,
  PRIMARY KEY (chain_id, position)
) WITHOUT ROWID;

-- Gradings are always attributed: a grader and a source reference are mandatory.
CREATE TABLE hadith_gradings (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  hadith_id         INTEGER NOT NULL REFERENCES hadiths(id),
  grade             TEXT NOT NULL CHECK (grade IN ('sahih', 'sahih_li_ghayrihi', 'hasan', 'hasan_li_ghayrihi', 'daif', 'daif_jiddan', 'mawdu', 'other')),
  grade_text        TEXT NOT NULL,
  grader_entity_id  TEXT NOT NULL REFERENCES entities(id) CHECK (grader_entity_id LIKE 'person:%'),
  reference_id      INTEGER NOT NULL REFERENCES entity_references(id),
  note              TEXT,
  UNIQUE (hadith_id, grader_entity_id, reference_id)
);
