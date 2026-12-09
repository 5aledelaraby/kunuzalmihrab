# Database design

Engine: Cloudflare D1 (SQLite) behind the `SqlDatabase` interface (`packages/database/src/sql.ts`). The same SQL runs in tests on `node:sqlite` with foreign keys enforced, so every migration and query is exercised on the real dataset in CI.

## Conventions

- Migrations in `packages/database/migrations/NNNN_name.sql`, applied in order by `wrangler d1 migrations apply`; never edited after release — add a new migration.
- Timestamps: ISO-8601 UTC text. Soft deletion via `deleted_at` where history matters (users, content).
- `CHECK` constraints for enumerations; foreign keys everywhere; `WITHOUT ROWID` for pure join tables.
- JSON columns only for genuinely free-form data (`quran_editions.transforms`, `audit_events.detail`).
- Every content table references `sources(id)`.

## Implemented schema (migrations 0001–0007)

Migrations 0004–0007 (Addendum V2): `entity_kinds`, `entities`, `entity_references`, `relationships` (replaces `entity_relationships`), rebuilt `content_items` / `content_versions` / `editorial_reviews` with the addendum states, `content_checks`, `review_assignments`, `import_errors`, provenance columns on `sources`, edition versioning and immutability triggers on the Quran tables, the hadith tables (`hadith_collections`, `hadith_numbering_schemes`, `hadiths`, `hadith_matn`, `isnad_chains`, `isnad_links`, `hadith_gradings`), `name_search` (trigram) and `search_stats`. See [knowledge-core.md](knowledge-core.md), [sacred-text-integrity.md](sacred-text-integrity.md). The diagram below shows the original core; the knowledge-core tables attach to `entities`.

```mermaid
erDiagram
  languages ||--o{ content_items : "language"
  sources ||--o{ quran_editions : provides
  sources ||--o{ surahs : provides
  sources ||--o{ ayahs : provides
  sources ||--o{ reciters : provides
  sources ||--o{ recitations : provides
  sources ||--o{ content_sources : cited_by
  sources ||--o{ entity_relationships : evidences
  surahs ||--o{ ayahs : contains
  ayahs ||--o{ ayah_texts : "text per edition"
  quran_editions ||--o{ ayah_texts : ""
  reciters ||--o{ recitations : records
  riwayat ||--o{ recitations : "riwayah"
  moshaf_types ||--o{ recitations : type
  recitations ||--o{ recitation_surahs : available
  surahs ||--o{ recitation_surahs : ""
  topics ||--o{ topics : parent
  topics ||--o{ content_items : classifies
  content_items ||--o{ content_versions : versions
  content_items ||--o{ content_sources : references
  content_items ||--o{ editorial_reviews : reviewed
  users ||--o{ user_roles : ""
  roles ||--o{ user_roles : ""
  roles ||--o{ role_permissions : ""
  permissions ||--o{ role_permissions : ""
```

| Table                                                                       | Purpose                                                        | Notable constraints / indexes                                                          |
| --------------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `languages`                                                                 | ar, en enabled; id, ur, tr, fr, es, ms, bn prepared (disabled) | `dir` CHECK                                                                            |
| `sources`                                                                   | provenance and licence of every dataset                        | `license_status` CHECK (verified/pending/restricted/unknown)                           |
| `import_runs`                                                               | each seeded dataset with manifest checksum                     | —                                                                                      |
| `users`, `roles`, `permissions`, `role_permissions`, `user_roles`           | RBAC (auth arrives with admin)                                 | roles seeded from the brief; **mapping not seeded** (awaiting approval)                |
| `topics`                                                                    | taxonomy tree                                                  | unique `path`                                                                          |
| `content_items`, `content_versions`, `content_sources`, `editorial_reviews` | content engine with versions and review trail                  | status CHECK = the 8 editorial statuses; `nature` CHECK; unique (type, language, slug) |
| `entity_relationships`                                                      | knowledge graph edges                                          | `source_id NOT NULL`; unique edge; index on object                                     |
| `audit_events`                                                              | append-only trail                                              | triggers abort UPDATE/DELETE                                                           |
| `quran_editions`                                                            | uthmani, simple, en-saheeh …                                   | `transforms` records any change to source text                                         |
| `surahs`                                                                    | 114 rows                                                       | unique revelation order                                                                |
| `ayahs`                                                                     | 6,236 rows, id = mushaf position                               | CHECK ranges; indexes on page, juz, hizb                                               |
| `ayah_texts`                                                                | text per edition, as received                                  | PK (ayah_id, edition_id)                                                               |
| `ayah_search`                                                               | FTS5 index of normalized copies                                | `unicode61 remove_diacritics 2`                                                        |
| `riwayat`, `moshaf_types`, `reciters`, `recitations`, `recitation_surahs`   | audio directory                                                | https-only server URL CHECK                                                            |

## Planned tables (added with their phase)

| Phase          | Tables                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 3 Radio        | `radio_stations`, `radio_stream_checks`                                                                                        |
| 4 Tafsir       | `tafsir_works`, `tafsir_entries (work_id, surah, ayah_from, ayah_to, text, source_ref)`                                        |
| 4 Hadith       | ✅ created in migration 0006 (no data yet); still planned: `sharh_entries`                                                     |
| 4 Fiqh         | `schools`, `fiqh_issues`, `fiqh_positions (issue_id, school_id, standing, summary_content_id)`, `fatwa_references`             |
| 4 People/books | `scholars`, `books`, `book_editions`, `events`, `places`                                                                       |
| 4 Adhkar       | `supplications`, `supplication_texts`, `supplication_sources (grading, repeat_count only when sourced)`                        |
| 5 Learning     | `learning_paths`, `courses`, `lessons`, `quizzes`, `quiz_items`, `user_progress`                                               |
| Accounts       | `sessions`, `bookmarks`, `playlists`, `playlist_items`, `reading_history`, `listening_events (aggregated, privacy-preserving)` |

## Data volumes and pagination

Current: ~6,236 verses × 3 editions, ~300 recitations, ~25k recitation-surah rows; seeded database ≈ 6 MB. Planned scenario (brief §16): hundreds of thousands of hadith records and millions of user events. Rules: keyset pagination on large tables (`WHERE id > ? ORDER BY id LIMIT ?`), offset pagination only where totals are small (reciters, search pages ≤ 5,000 offset).

## Migration path

Repositories depend on `SqlDatabase`, not on D1. If D1 limits are reached (see [scaling-strategy.md](scaling-strategy.md)), the plan is: (1) shard user data from reference data into separate D1 databases; (2) move user data to a managed Postgres via Hyperdrive behind the same repository interfaces; (3) move search to a dedicated engine behind `SearchProvider`.

## Retention

- Reference content: kept with full version history; deprecated, never deleted.
- `audit_events`: append-only; retention to be decided with the owner (proposed: indefinitely for content, 2 years for operational events).
- User data (future): only what features need; deleted on account deletion; listening analytics stored aggregated without identifiers.
