# Data quality gates

`pnpm data:quality` builds the database from the verified datasets exactly as D1 is seeded and runs the checks below; `--check-media` also samples 20 audio URLs over the network. Output: `reports/data-quality.{json,md}`. Any **critical** failure exits non-zero, fails CI and blocks publication. `pnpm data:verify` runs the dataset gate, the canonical lock check and this report.

| Addendum §12 item                                      | Check                                                                         | Severity                                                      |
| ------------------------------------------------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Invalid Quran verse numbers; missing or corrupted text | `verifyQuranDataset` (counts, contiguity, divisions, Arabic-only, no markup)  | critical                                                      |
| Unexpected changes to canonical Quran editions         | canonical lock; DB edition checksums vs text                                  | critical                                                      |
| Missing translation provenance                         | every translation edition has a primary reference                             | critical                                                      |
| Broken foreign keys                                    | `PRAGMA foreign_key_check`                                                    | critical                                                      |
| Duplicate records                                      | duplicate verse keys (critical); same-name reciters (warning, human decision) | critical / warning                                            |
| Missing sources                                        | every verse and recitation names its source                                   | critical                                                      |
| Invalid references                                     | `entity_references.verse_ref` within real verse counts                        | critical                                                      |
| Invalid relationship targets                           | subject/object kinds allowed by the predicate                                 | critical                                                      |
| Inconsistent hadith metadata                           | gradings attributed (grader + reference)                                      | critical                                                      |
| Identity                                               | every verse and reciter has a valid entity id                                 | critical                                                      |
| Unlicensed assets                                      | sources whose licence is not verified                                         | warning (production shows them while the licence gate is off) |
| Human approval of imports                              | import runs without a named approver                                          | warning                                                       |
| Broken media URLs                                      | HEAD on sampled audio URLs (`--check-media`)                                  | warning                                                       |
| Unsafe migrations                                      | destructive statements declared and guarded                                   | critical                                                      |

Tests also cover these rules directly (database, quran, editorial, hadith, API suites).

Latest run (2026-12-09): all critical checks pass; warnings — 4 sources not licence-verified; 2 datasets applied before the approval gate (owner approval pending); 20/20 sampled audio URLs responded.

All reports state: automated checks verify structure and consistency only, never religious authenticity.
