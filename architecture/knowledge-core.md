# Knowledge Core

The Knowledge Core is the single foundation every discipline builds on (Addendum V2 §1). It gives every knowledge item a **stable, typed identity** and shared services for references, relationships, versions, review, publication status and provenance. Domain modules keep their own data; the core never stores a second copy of it.

## Entity identity

- Id format: `<kind>:<key>` — e.g. `surah:2`, `ayah:2:255`, `quran-edition:uthmani@1`, `reciter:mp3quran-123`, `hadith:<collection>/<scheme>/<number>`, `person:<slug>`, `topic:fiqh/salah`, `article:ar/<slug>`.
- Defined in `packages/knowledge-core/src/kinds.ts` (kind → owning module, key pattern) and `ids.ts` (build/parse/validate).
- Stored in `entities` (migration 0004): id, kind (FK `entity_kinds`), labels, status (`active`/`superseded`/`withdrawn`), `superseded_by`, `import_run_id`. A trigger makes id and kind permanent.
- One `person` kind serves scholars, authors, narrators, companions and prophets, so the same person is never duplicated across modules.
- Today 6,236 verses, 114 surahs, 3 editions, 244 reciters, 299 recitations, 20 riwayat and the taxonomy topics have entities (checked by the data quality report).

## Shared services

| Service                                                                  | Where                                                                                               | Status                                                                                          |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Identity and kinds                                                       | `@mihrab/knowledge-core` (ids, kinds), `entities`                                                   | Implemented and tested                                                                          |
| References (multiple per claim, primary / secondary / editorial summary) | `entity_references`, `EntityReferenceSchema`, `hasAuthoritativePrimary`                             | Implemented and tested                                                                          |
| Relationships (typed, with basis) and knowledge paths                    | `@mihrab/knowledge-core` predicates/graph, `KnowledgeRepository`, `/v1/knowledge/*`                 | Implemented and tested — see [knowledge-graph.md](knowledge-graph.md)                           |
| Versions (immutable)                                                     | `content_versions` + triggers                                                                       | Implemented and tested                                                                          |
| Editorial review and publication status                                  | `@mihrab/editorial`, `EditorialRepository`, `editorial_reviews` (append-only)                       | Implemented and tested — see [religious-content-governance.md](religious-content-governance.md) |
| Provenance and licensing                                                 | `sources` (authority, licence, copyright), manifests                                                | Implemented and tested — see [source-provenance.md](source-provenance.md)                       |
| Languages and translations                                               | `languages`, `content_items.translation_of` + `translation_source` (required), translation editions | Implemented (schema); translation management UI designed                                        |
| Topics and classification                                                | `topics` ↔ `topic:` entities from `taxonomy.json`                                                   | Implemented and tested                                                                          |

## Domain modules (Addendum V2 §10)

Each module owns its models, validation, service interfaces, API contracts and tables. Shared infrastructure lives in the core; business rules stay in the module.

| Module                           | Package / tables                                                                           | Models & validation                     | Service / API                        | Status                                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------- |
| Quran                            | `@mihrab/quran`; `surahs`, `ayahs`, `ayah_texts`, `quran_editions`                         | ✅                                      | ✅ `/v1/quran/*`                     | Implemented and tested                                                                 |
| Audio                            | `@mihrab/audio`; `reciters`, `recitations`, `riwayat`                                      | ✅                                      | ✅ `/v1/reciters`, player            | Implemented and tested                                                                 |
| Search                           | `@mihrab/search`; `ayah_search`, `name_search`, `search_stats`                             | ✅                                      | ✅ `/v1/search*`                     | Implemented and tested                                                                 |
| Editorial                        | `@mihrab/editorial`; content tables                                                        | ✅                                      | Repository ✅; admin API/UI designed | Implemented but not exposed                                                            |
| Sources                          | `@mihrab/content` (provenance), `@mihrab/sources` (provider adapters), `@mihrab/ingestion` | ✅                                      | ✅ `/v1/sources`, `/v1/datasets`     | Implemented and tested                                                                 |
| Hadith                           | `@mihrab/hadith`; `hadith_*`, `isnad_*`                                                    | ✅                                      | —                                    | Implemented and tested (model and schema); **no data — blocked on a licensed dataset** |
| Radio                            | adapter in `@mihrab/sources`                                                               | —                                       | —                                    | Designed, not implemented                                                              |
| Tafsir                           | kinds `tafsir-work`, `tafsir-entry`                                                        | —                                       | —                                    | Designed (entry = verse range + work + exact reference)                                |
| Aqeedah, Seerah, Islamic history | kinds `article`, `event`, `place`, `person`                                                | —                                       | —                                    | Designed                                                                               |
| Fiqh                             | kinds `fiqh-issue`, `fatwa`; `RULING_STANDING`                                             | partial (standing, review requirements) | —                                    | Designed                                                                               |
| Scholars, Books                  | kinds `person`, `book`, `book-edition`                                                     | —                                       | —                                    | Designed                                                                               |
| Supplications                    | kind `supplication`; review requirements                                                   | partial                                 | —                                    | Designed                                                                               |
| Learning                         | kinds `course`, `lesson`                                                                   | —                                       | —                                    | Designed                                                                               |

## Avoiding duplicated records

- Identity lives once in `entities`; domain rows reference it (`content_items.entity_id`, `hadiths.entity_id`, …) or derive it deterministically (`ayah:s:a`).
- Structural relations (verse ⊂ surah, recitation → reciter) are derived from domain tables, not stored twice.
- Suspected duplicates are reported by the quality report (e.g. reciters sharing a name) for human decision; nothing is merged automatically.
