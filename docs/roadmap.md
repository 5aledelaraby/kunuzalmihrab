# Roadmap

> **Plan of 9 December 2026, kept as a record.** The site is live since then, and most of what stands here as next or blocked was built in December: radio, tafsir, hadith, books, the encyclopedia, memorization, adhkar, prayer times. What is waiting now: [STATUS.md](../STATUS.md).

| Phase                  | Scope (brief §18)                                                                                 | Status                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 0 Foundation           | Monorepo, strict TS, lint/format, tests, tokens, database foundation, CI, docs, security baseline | ✅ done (CI workflow written, not yet run on a CI service)  |
| 1 Core platform        | Navigation, home, search foundation, content engine schema, categories, ar/en, SEO, responsive    | ✅ done except content engine UI (Phase 6)                  |
| 2 Quran                | Schema, surahs/verses, reading UI, Mushaf navigation, reciters, player, favourites, bookmarks     | ✅ done; printed-page Mushaf images and verse pages pending |
| 3 Radio & audio        | Radio directory, live playback, stream monitoring, recovery, recitation metadata                  | ⏳ next — adapter ready                                     |
| 4 Encyclopedia         | Taxonomy ✅; tafsir, hadith, aqeedah, fiqh, seerah, scholars, books, adhkar                       | ⏳ blocked on licensed datasets and reviewers               |
| 5 Learning             | Paths, courses, lessons, quizzes, memorization tracking, children                                 | ⏳                                                          |
| 6 Administration       | CMS, editorial workflow UI, source verification, RBAC, import tools, audit, analytics             | ⏳                                                          |
| 7 Production readiness | Security, performance, accessibility, SEO audits; backups; monitoring; deploy docs                | ⏳ — production deploy needs approval                       |

## Addendum V2 (foundation strengthening) — done 2026-12-09

Knowledge Core, provenance, governance, sacred text integrity, hadith model, ingestion platform, knowledge graph, search upgrades, API governance, data quality gates, security/DR documentation. See [addendum-v2-audit.md](addendum-v2-audit.md) and [review/2026-12-09-status.md](review/2026-12-09-status.md).

## Next three steps (proposed order)

1. **Unblock production:** buy the domain, create the Cloudflare account, verify the four source licences (or replace sources), deploy to **staging** (with approval).
2. **Phase 3 radio** and recitation mirrors (source fallback with real data).
3. **Tafsir** as the first encyclopedia content (licence check per work), then verse pages that carry tafsir.
