# ADR-0010: Ingestion is preview-by-default and needs a named human approval

**Status:** accepted · 2026-12-09 (Addendum V2 §4)

**Decision.** All imports run through `@mihrab/ingestion` stages. Without `--approve "<name>"` an import only previews and writes a report. Applying writes to a staging directory, re-validates, and swaps atomically (backup kept until success). Restricted/unknown licences are refused. History is appended to `data/import-history.jsonl` and `import_runs`. Applying never publishes.

**Consequences.** The current datasets were applied before this gate; they are flagged in the quality report until the owner approves them.
