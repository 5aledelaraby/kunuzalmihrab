-- Quran: editions with provenance, surahs, verse structure, texts per edition, search index.

CREATE TABLE quran_editions (
  id          TEXT PRIMARY KEY,                       -- 'uthmani', 'simple', 'en-saheeh', ...
  kind        TEXT NOT NULL CHECK (kind IN ('script', 'translation')),
  language    TEXT NOT NULL REFERENCES languages(code),
  name        TEXT NOT NULL,
  author      TEXT,
  source_id   TEXT NOT NULL REFERENCES sources(id),
  transforms  TEXT NOT NULL DEFAULT '[]'              -- JSON array describing any change to the source text
);

CREATE TABLE surahs (
  number            INTEGER PRIMARY KEY CHECK (number BETWEEN 1 AND 114),
  name_arabic       TEXT NOT NULL,
  name_simple       TEXT NOT NULL,
  name_complex      TEXT NOT NULL,
  revelation_place  TEXT NOT NULL CHECK (revelation_place IN ('makkah', 'madinah')),
  revelation_order  INTEGER NOT NULL UNIQUE,
  bismillah_pre     INTEGER NOT NULL CHECK (bismillah_pre IN (0, 1)),
  verses_count      INTEGER NOT NULL CHECK (verses_count > 0),
  page_start        INTEGER NOT NULL,
  page_end          INTEGER NOT NULL,
  source_id         TEXT NOT NULL REFERENCES sources(id)
);

-- id is the verse's position in the mushaf (1..6236).
CREATE TABLE ayahs (
  id       INTEGER PRIMARY KEY CHECK (id BETWEEN 1 AND 6236),
  surah    INTEGER NOT NULL REFERENCES surahs(number),
  ayah     INTEGER NOT NULL CHECK (ayah > 0),
  juz      INTEGER NOT NULL CHECK (juz BETWEEN 1 AND 30),
  hizb     INTEGER NOT NULL CHECK (hizb BETWEEN 1 AND 60),
  rub      INTEGER NOT NULL CHECK (rub BETWEEN 1 AND 240),
  page     INTEGER NOT NULL CHECK (page BETWEEN 1 AND 604),
  ruku     INTEGER NOT NULL,
  manzil   INTEGER NOT NULL CHECK (manzil BETWEEN 1 AND 7),
  sajdah   INTEGER,                                   -- ordinal per the primary source; see review items
  source_id TEXT NOT NULL REFERENCES sources(id),
  UNIQUE (surah, ayah)
);
CREATE INDEX ayahs_page ON ayahs(page);
CREATE INDEX ayahs_juz ON ayahs(juz);
CREATE INDEX ayahs_hizb ON ayahs(hizb);

-- Text of each verse in each edition, stored exactly as received.
CREATE TABLE ayah_texts (
  ayah_id     INTEGER NOT NULL REFERENCES ayahs(id),
  edition_id  TEXT NOT NULL REFERENCES quran_editions(id),
  text        TEXT NOT NULL CHECK (length(text) > 0),
  PRIMARY KEY (ayah_id, edition_id)
) WITHOUT ROWID;

-- Search index: normalized (lossy) copies used only for matching. Display always reads ayah_texts.
CREATE VIRTUAL TABLE ayah_search USING fts5(
  ayah_id UNINDEXED,
  edition_id UNINDEXED,
  content,
  tokenize = 'unicode61 remove_diacritics 2'
);
