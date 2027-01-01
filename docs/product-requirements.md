# Product requirements

Status key: ✅ implemented and tested · 🟡 partial · ⏳ planned · ⛔ blocked. Written on 9 December 2026: many ⏳ rows are live since then, see [STATUS.md](../STATUS.md).

## Quran (brief §4.1)

| Requirement                                        | Status | Notes                                                                                |
| -------------------------------------------------- | ------ | ------------------------------------------------------------------------------------ |
| Complete Quran navigation, surahs and verses       | ✅     | 114 surah pages ×2 languages                                                         |
| Uthmani script (verified source) and simple script | ✅     | Toggle; both from Quran.com, cross-checked                                           |
| Accurate verse numbering                           | ✅     | Integrity gate + byte-for-byte rendering test                                        |
| Juz, Hizb, quarter and page navigation             | ✅     | 30 juz pages, 604 page views, hizb/quarter index                                     |
| Sajdah markers                                     | 🟡     | Shown attributed to the primary source; difference (22:77) awaiting scholarly review |
| Reading modes, font size, night mode               | ✅     | With translation / Arabic only; A−/A+; dark theme (system or manual)                 |
| Bookmarks, reading history, last position          | ✅     | On device; sync with accounts ⏳                                                     |
| Responsive Mushaf interface                        | 🟡     | Text-based page view; printed-page images ⏳ (need a licensed image set)             |

## Reciters and audio (§4.2–4.3)

| Requirement                                              | Status | Notes                                                      |
| -------------------------------------------------------- | ------ | ---------------------------------------------------------- |
| Searchable reciter directory, riwayah filter             | ✅     | 244 reciters                                               |
| Reciter profiles with recitations and surah availability | ✅     | Biographies only when verified ⏳                          |
| Favorite and recently played reciters                    | ✅     | On device                                                  |
| Persistent player, play/pause/seek/prev/next/queue       | ✅     | Survives navigation                                        |
| Repeat one/all, shuffle, speed, sleep timer              | ✅     |                                                            |
| Resume playback                                          | ✅     | Restores paused at saved position                          |
| Keyboard and lock-screen controls                        | ✅     | Space/K, J/L; Media Session                                |
| Error, network-interruption recovery, source fallback    | ✅     | Fallback activates when a recitation has mirrors (data ⏳) |
| Playlists                                                | ⏳     |                                                            |
| Privacy-preserving playback analytics                    | ⏳     |                                                            |

## Radio (§4.4) — ⏳ Phase 3 (adapter ready)

## Encyclopedia (§5) — ⏳ Phase 4; taxonomy defined ([encyclopedia-taxonomy.md](encyclopedia-taxonomy.md)), schema for content engine, sources, reviews and knowledge graph in place.

## Trust (§6)

| Requirement                                               | Status                                 |
| --------------------------------------------------------- | -------------------------------------- |
| Source records with licence status, retrieval date, notes | ✅                                     |
| Editorial statuses (8) and publish gate                   | ✅ (logic + schema; admin UI ⏳)       |
| Version history, audit log                                | ✅ schema (append-only audit enforced) |
| Distinguish verified reference / editorial / AI-assisted  | ✅ schema field `nature`               |

## Search (§7)

| Requirement                                                        | Status         |
| ------------------------------------------------------------------ | -------------- |
| Arabic search with and without tashkeel, letter normalization      | ✅             |
| Arabic + English                                                   | ✅             |
| Exact phrase, partial (prefix)                                     | ✅             |
| Filters (surah)                                                    | ✅ API · UI ⏳ |
| Recent searches                                                    | ✅ on device   |
| Other scopes, facets, typo tolerance, suggestions, transliteration | ⏳             |

## Platform

| Requirement                                                                  | Status                                           |
| ---------------------------------------------------------------------------- | ------------------------------------------------ |
| Arabic-first RTL, English                                                    | ✅                                               |
| SEO: canonical, hreflang, sitemaps, robots, JSON-LD, breadcrumbs, Open Graph | ✅                                               |
| Accessibility (axe: no serious/critical issues on key pages)                 | ✅                                               |
| Mobile layouts (no horizontal overflow)                                      | ✅                                               |
| Admin / CMS / RBAC UI                                                        | ⏳ Phase 6                                       |
| Learning                                                                     | ⏳ Phase 5                                       |
| Production deployment                                                        | ⛔ needs domain, Cloudflare account and approval |

## Non-functional targets

- LCP < 2.0 s on 4G for reading pages; CLS < 0.05; API p95 < 200 ms (edge).
- WCAG 2.1 AA.
- No personal data collected without accounts; minimal data with accounts.
