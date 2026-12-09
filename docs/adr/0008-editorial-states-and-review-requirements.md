# ADR-0008: Editorial states, per-type review requirements and separation of duties

**Status:** accepted (transition table and approval counts proposed) · 2026-12-09 (Addendum V2 §3)

**Context.** The addendum defines a new state list that differs from the original brief, and asks for per-type requirements, multiple reviewers, separation of duties, immutable decisions and a clear distinction between human review and AI.

**Decision.** Canonical states = addendum list + `deprecated` from the original; `awaiting_verification` → `unverified`. Requirements per content type in `DEFAULT_REQUIREMENTS` (fields and checks from the addendum; approvals configurable, default 1). Only humans review/approve/publish (code + DB CHECK); the author's approval never counts; decisions and versions are immutable (triggers). The content tables (empty) were rebuilt in a guarded migration.

**Consequences.** Owner must confirm the state mapping, transitions and approval counts.
