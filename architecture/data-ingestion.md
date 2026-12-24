# Data ingestion platform

`@mihrab/ingestion` is the reusable pipeline for every dataset (Addendum V2 §4). The reciter import runs on it today; the Quran import adds the sacred-text stages on top.

## Readers

| Format | Reader                      | Notes                                                                               |
| ------ | --------------------------- | ----------------------------------------------------------------------------------- |
| JSON   | `readJson(text, path)`      | array at a dotted path                                                              |
| JSONL  | `readJsonl(lines, errors)`  | streaming; bad lines become errors, not crashes                                     |
| CSV    | `readCsv(text)`             | RFC 4180: quotes, escaped quotes, embedded newlines, CRLF, BOM; strict field counts |
| XML    | `readXml(text, recordPath)` | attributes as `@_name`                                                              |
| APIs   | `@mihrab/sources` adapters  | Zod-validated, retries, typed errors                                                |

## Stages

1. **Source registration** — source id, licence, registering person.
2. **Inspection** — records read; unreadable input fails the run.
3. **Schema validation** — per record, errors with position.
4. **Normalization** — plan-defined, never applied to sacred text.
5. **Duplicate detection** — by plan key; duplicates are reported, never merged.
6. **Reference validation** — e.g. every recitation's riwayah exists.
7. **Relationship resolution** — cross-record checks (e.g. recitation ids unique across reciters).
8. **Licence validation** — `restricted`/`unknown` sources are refused; `pending` allowed with a warning (shown in production while the gate is off, [licence-gate.md](../docs/licence-gate.md)).
9. **Preview** — counts, rejection rate, first records; report written to `reports/imports/`.
10. **Human approval** — `--approve "<name>"`; without it nothing is written.
11. **Batch import** — batched writes with checkpoints.
12. **Error reporting** — issues with stage, position and key (capped, counted).
13. **Rollback / safe recovery** — writers stage data and swap atomically; failures keep the checkpoint for resume; `rollbackRun` and `rollbackImportRun` (DB rows by `import_run_id`).
14. **Import history** — `data/import-history.jsonl`; `import_runs` + `import_errors` tables.

Runs are blocked (fail closed) when the rejection rate exceeds `maxErrorRate` (default 0) or relationship resolution fails. Applying an import never publishes: imported content enters as `imported` and goes through editorial review.

## Large datasets

Streaming readers, bounded issue lists, key-only duplicate sets, batched writes (default 500), resumable checkpoints (`CheckpointStore`), and D1 seed chunking (~900 KB files). Very large sources (hundreds of thousands of hadith) are imported collection by collection, each as its own run.

## Status

Implemented and tested (12 pipeline tests; live preview of the reciter dataset: 244/244 valid). Database writer for content imports (rows stamped with `import_run_id`) — rollback implemented and tested; a generic DB batch writer will be added with the first content import.
