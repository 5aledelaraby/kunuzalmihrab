# Search engine

Search is an independent platform service behind `SearchProvider` (`packages/search`), so the engine can change without touching modules.

## Implemented and tested

| Capability                                                | How                                                                                                                                                                                                                               |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Arabic with and without diacritics; orthographic variants | `normalizeArabic` (tashkeel, Quranic marks, tatweel, `ـٰ`→ا, alef forms, ى/ي, ة/ه, ؤ/و, ئ/ي, digits) on a separate index; stored text untouched                                                                                    |
| Exact phrase, prefix (as-you-type), all-words             | `buildFtsQuery` (every token quoted — operators are plain text)                                                                                                                                                                   |
| English                                                   | translation index (licence-gated)                                                                                                                                                                                                 |
| Relevance ranking / mushaf order                          | FTS5 `bm25`; `sort=relevance                                                                                                                                                                                                      | mushaf` |
| Faceted filtering                                         | `surah` filter; `facets=true` returns counts by surah and juz                                                                                                                                                                     |
| Typo tolerance and transliteration (names)                | `name_search` trigram index of surah names (Arabic, transliteration, English) and reciter names; candidates ranked by trigram similarity (`albaqara`→Al-Baqarah, `yaseen`→Ya-Sin, misspelled Arabic names) — `/v1/search/suggest` |
| Search history                                            | on the device (recent searches)                                                                                                                                                                                                   |
| Search analytics                                          | `search_stats`: day × scope × normalized query → searches, zero results. No user, IP or session data                                                                                                                              |
| Pagination                                                | `limit`/`offset` with `nextOffset`                                                                                                                                                                                                |

## Not implemented (and not claimed)

| Capability                                           | Requirement before building                                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Root and morphology-aware search                     | A reliable, licensed morphology resource (e.g. Quranic Arabic Corpus — licence to verify) and evaluation set |
| Arabic synonyms                                      | A curated, reviewed synonym list                                                                             |
| Cross-language discovery (Arabic ↔ English concepts) | Licensed translations per language + concept mapping                                                         |
| Typo tolerance in full-text verse search             | Trigram index on verse text (size/latency evaluation)                                                        |
| Related topics                                       | Knowledge graph data (topics ↔ verses)                                                                       |
| Popular searches                                     | Built on `search_stats` once traffic exists                                                                  |
| Semantic search                                      | Owner approval; results labelled as AI-assisted discovery                                                    |

## Scaling path

Thresholds for moving to a dedicated engine behind `SearchProvider` (Meilisearch/Typesense/OpenSearch, or Vectorize for semantic discovery): p95 latency > 300 ms for a week; > 2 M indexed rows or index > 2 GB; facets across ≥ 3 scopes with counts; semantic discovery approved.

## Retention

`search_stats` rows older than 400 days are deleted by a scheduled job (**proposed**, not yet scheduled).
