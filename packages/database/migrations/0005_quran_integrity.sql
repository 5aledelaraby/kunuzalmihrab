-- Sacred text integrity layer (Addendum V2 §5).
-- Editions are versioned and checksummed. Canonical text cannot be updated or deleted
-- once an edition is active; a change requires a new edition version. Surah and verse
-- structure cannot be edited in place.

ALTER TABLE quran_editions ADD COLUMN version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1);
ALTER TABLE quran_editions ADD COLUMN status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'superseded'));
ALTER TABLE quran_editions ADD COLUMN script TEXT;
ALTER TABLE quran_editions ADD COLUMN orthography TEXT;
ALTER TABLE quran_editions ADD COLUMN text_checksum TEXT;
ALTER TABLE quran_editions ADD COLUMN supersedes TEXT REFERENCES quran_editions(id);

-- Texts may only be added to a draft edition.
CREATE TRIGGER ayah_texts_insert_draft_only BEFORE INSERT ON ayah_texts
WHEN (SELECT status FROM quran_editions WHERE id = new.edition_id) IS NOT 'draft'
BEGIN SELECT RAISE(ABORT, 'texts can only be added to a draft edition'); END;

CREATE TRIGGER ayah_texts_immutable_update BEFORE UPDATE ON ayah_texts
BEGIN SELECT RAISE(ABORT, 'canonical text is immutable: publish a new edition version instead'); END;

CREATE TRIGGER ayah_texts_immutable_delete BEFORE DELETE ON ayah_texts
WHEN (SELECT status FROM quran_editions WHERE id = old.edition_id) IS NOT 'draft'
BEGIN SELECT RAISE(ABORT, 'canonical text of an active edition cannot be deleted'); END;

-- An active edition is locked: only active → superseded is allowed, and the checksum is required.
CREATE TRIGGER quran_editions_activate BEFORE UPDATE OF status ON quran_editions
WHEN new.status = 'active' AND (new.text_checksum IS NULL OR length(new.text_checksum) <> 64)
BEGIN SELECT RAISE(ABORT, 'an edition needs its text checksum before activation'); END;

CREATE TRIGGER quran_editions_locked BEFORE UPDATE ON quran_editions
WHEN old.status <> 'draft' AND NOT (old.status = 'active' AND new.status = 'superseded'
  AND new.text_checksum IS old.text_checksum AND new.version = old.version AND new.id = old.id)
BEGIN SELECT RAISE(ABORT, 'an active edition is locked; create a new edition version'); END;

CREATE TRIGGER quran_editions_no_delete BEFORE DELETE ON quran_editions
WHEN old.status <> 'draft'
BEGIN SELECT RAISE(ABORT, 'only draft editions can be deleted'); END;

-- Verse and surah structure is fixed reference data.
CREATE TRIGGER ayahs_structure_immutable BEFORE UPDATE ON ayahs
BEGIN SELECT RAISE(ABORT, 'verse structure is immutable'); END;
CREATE TRIGGER surahs_structure_immutable BEFORE UPDATE ON surahs
BEGIN SELECT RAISE(ABORT, 'surah structure is immutable'); END;
