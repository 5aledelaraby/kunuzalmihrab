# ADR-0005: Packages are created when they have code

**Status:** accepted · 2026-12-09

**Context.** The brief suggests ~25 packages and 4 apps. Empty packages and apps would look complete without being so (brief rule 8).

**Decision.** Create a package or app only when it has working code and tests. Implemented: `i18n`, `design-system`, `content` (provenance, editorial, taxonomy), `quran`, `search`, `audio`, `sources`, `database`, `seo`, `contracts`; apps `api` and `website`. Validation schemas live with their domain packages and in `contracts` instead of a separate `validation` package. `admin`, `learning`, `hadith`, `tafsir`, `fiqh`, `ui`, `permissions`, `analytics` are created in their phases (roadmap.md).

**Consequences.** The repository shows exactly what exists; the domain model and database design document the rest.
