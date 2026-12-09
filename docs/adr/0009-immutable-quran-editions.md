# ADR-0009: Immutable, versioned Quran editions with a canonical lock

**Status:** accepted · 2026-12-09 (Addendum V2 §5)

**Decision.** Editions are versioned and activated only with the checksum of their exact text; active editions and their texts cannot be updated or deleted (triggers); a text change is a new edition version. `data/quran/canonical.lock.json` holds per-edition and per-surah checksums; imports refuse text changes without `--new-edition-version`; CI fails on any unexpected change. `compareEditions` shows exactly what changed.

**Consequences.** Correcting a text means publishing a new version (with review), never editing in place. Runtime selection between several active versions of the same edition is designed, not built.
