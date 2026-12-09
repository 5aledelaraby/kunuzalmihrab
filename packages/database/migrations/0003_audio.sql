-- Recitations: riwayat, recitation types, reciters, recitations (moshaf) and surah availability.

CREATE TABLE riwayat (
  id         INTEGER PRIMARY KEY,
  name_ar    TEXT NOT NULL,
  name_en    TEXT,
  source_id  TEXT NOT NULL REFERENCES sources(id)
);

CREATE TABLE moshaf_types (
  id         INTEGER PRIMARY KEY,
  name_ar    TEXT NOT NULL,
  name_en    TEXT,
  source_id  TEXT NOT NULL REFERENCES sources(id)
);

CREATE TABLE reciters (
  id             INTEGER PRIMARY KEY,                 -- provider id (MP3Quran)
  name_ar        TEXT NOT NULL,
  name_en        TEXT,
  search_name    TEXT NOT NULL,                       -- normalized Arabic + English names, for filtering
  bio_content_id INTEGER REFERENCES content_items(id), -- verified biography, when one exists
  source_id      TEXT NOT NULL REFERENCES sources(id)
);

CREATE TABLE recitations (
  id              INTEGER PRIMARY KEY,                -- provider moshaf id
  reciter_id      INTEGER NOT NULL REFERENCES reciters(id),
  riwayah_id      INTEGER NOT NULL REFERENCES riwayat(id),
  moshaf_type_id  INTEGER REFERENCES moshaf_types(id),
  name_ar         TEXT NOT NULL,
  name_en         TEXT,
  server_url      TEXT NOT NULL CHECK (server_url LIKE 'https://%'),
  surah_count     INTEGER NOT NULL CHECK (surah_count BETWEEN 0 AND 114),
  audio_format    TEXT NOT NULL DEFAULT 'mp3',
  source_id       TEXT NOT NULL REFERENCES sources(id)
);
CREATE INDEX recitations_reciter ON recitations(reciter_id);
CREATE INDEX recitations_riwayah ON recitations(riwayah_id);

CREATE TABLE recitation_surahs (
  recitation_id  INTEGER NOT NULL REFERENCES recitations(id),
  surah          INTEGER NOT NULL REFERENCES surahs(number),
  PRIMARY KEY (recitation_id, surah)
) WITHOUT ROWID;
