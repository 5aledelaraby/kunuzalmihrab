# Implementation status (2026-12-09, after the final review)

See [review/2026-12-final-review.md](review/2026-12-final-review.md) for the review's changes and evidence. Test totals after the review: **261 unit/integration** (database 46, api 42, quran 29, editorial 12, others unchanged) and **80 end-to-end**, all passing. **Production is blocked by R17** (Quran Foundation terms).

Status levels (Addendum V2 §15): **Implemented and tested** · **Implemented but not fully tested** · **Designed but not implemented** · **Blocked by missing data or credentials** · **Requires human scholarly review**.

## Test results (actually run on 2026-12-09)

| Suite                                                                                                            | Result                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Typecheck (16 tasks incl. website `astro check` and root scripts)                                                | pass                                                                                                                                                                                            |
| ESLint, Prettier                                                                                                 | pass                                                                                                                                                                                            |
| Unit / integration / contract tests                                                                              | **231 passed** — api 37, design-system 31, database 29, audio 23, quran 23, search 18, ingestion 12, editorial 10, knowledge-core 9, sources 9, seo 8, content 7, i18n 6, hadith 5, contracts 4 |
| Data gates (`pnpm data:verify`: dataset integrity, canonical lock, quality report)                               | pass — 0 critical failures; 2 warnings (licences pending; datasets applied before the approval gate)                                                                                            |
| Live import preview (Quran.com, AlQuran.cloud, MP3Quran)                                                         | canonical text identical to the lock; 244/244 reciters valid; data files untouched                                                                                                              |
| Live media check                                                                                                 | 20/20 sampled audio URLs responded                                                                                                                                                              |
| Local D1 (Workers runtime): 7 migrations + 8 seed files; endpoint smoke tests                                    | pass; text-immutability trigger verified on D1                                                                                                                                                  |
| End-to-end (Playwright: desktop + Pixel 7; site on the Workers runtime with production headers; API on local D1) | **80 passed**                                                                                                                                                                                   |

## Implemented and tested

- **Knowledge Core:** entity registry with permanent typed ids (7,057 entities: verses, surahs, editions, reciters, recitations, riwayat, topics); kinds owned by modules.
- **Provenance:** source authority, publication year, copyright restrictions, attribution; multiple references per claim with primary / secondary / editorial-summary roles; publish requires an authoritative primary reference.
- **Governance:** addendum states (+ `deprecated`); per-content-type requirements; multiple reviewers; separation of duties; human-only approval (code + DB); immutable decisions, versions and audit; reviewer assignments; editorial queues; version diff.
- **Sacred text integrity:** versioned editions activated with checksums; database triggers forbid editing or deleting canonical text and verse structure; canonical lock with per-surah change detection; comparison tool; search representations separate.
- **Hadith model:** distinct matn (one original Arabic), numbering schemes, isnad chains of persons, attributed gradings, variants as separate records — schema, validation and constraints.
- **Ingestion platform:** JSON/JSONL/CSV/XML readers; 14 stages; preview by default; named human approval; checkpoints and resume; atomic swap and rollback; history. The reciter import runs on it.
- **Knowledge graph:** 14 typed predicates with kinds and basis; stored edges require a reference or review; structural edges derived; entity / relations / paths API.
- **Search:** facets (surah, juz), sort, `nextOffset`, typo-tolerant name suggestions (Arabic, transliteration, English) in API and search page, anonymous aggregated statistics.
- **API governance:** OpenAPI 3.1 generated from contracts (test ensures every route is documented); `/v1/datasets` freshness; consistent pagination and problem documents.
- **Data quality:** 20 automated checks with a report; critical failures block CI; migration safety control.
- Everything from Phases 0–2 (reading, Mushaf navigation, reciters, persistent player, bookmarks, SEO, accessibility).

## Implemented but not fully tested

- Authorization middleware (`requirePermission`): unit-tested, not mounted (no write API yet).
- Search statistics on remote D1 (verified on local D1 only).
- CI workflows (`ci.yml`, `security.yml`): written, never run (no repository connected).

## Designed but not implemented

Admin app (CMS, queues UI, diff viewer UI, bulk editing, dashboards) · authentication via Cloudflare Access · metrics and error monitoring · scheduled provider-health and statistics-retention jobs · runtime selection between several versions of an edition · root/morphology search, synonyms, cross-language discovery · radio · tafsir, aqeedah, fiqh, seerah, history, scholars, books, supplications, learning modules (charters in `architecture/knowledge-core.md`).

## Blocked by missing data or credentials

| Item                                                                        | Needs                                                        |
| --------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Turning the production licence gate on ([licence-gate.md](licence-gate.md)) | Licence verification of the four sources                     |
| Staging/production deploy, backups, restore drills, rate limiting, WAF      | Domain + Cloudflare account + owner approval                 |
| Hadith, tafsir and encyclopedia content                                     | Licensed datasets                                            |
| Owner approval of the current datasets                                      | Owner runs the import with `--approve` (or records approval) |

## Requires human scholarly review

- Sajdah positions (22:77 listed by AlQuran.cloud, not by Quran.com).
- Source authority of each source (`authoritative` cannot be set by code).
- Underlying printed mushaf of the Uthmani text.
- Owner decisions: editorial state mapping (C1), transition table, approvals per content type, role permissions, retention periods, RPO/RTO targets.
