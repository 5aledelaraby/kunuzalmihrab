# ADR-0012: Modular domains with honest status (amends ADR-0005)

**Status:** accepted · 2026-12-09 (Addendum V2 §10)

**Decision.** Every discipline is a domain module with an owner, model, validation, service interface, contracts, tables, tests and docs. A package exists when its model and tests exist (new: `knowledge-core`, `editorial`, `ingestion`, `hadith`); other modules have charters and status in `architecture/knowledge-core.md`. No microservices: one modular codebase; extraction only when operations require it.

**Consequences.** Module status is always one of: implemented and tested · implemented but not fully tested · designed · blocked · requires scholarly review.
