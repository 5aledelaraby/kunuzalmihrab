# ADR-0007: A unified entity registry as the Knowledge Core

**Status:** accepted · 2026-12-09 (Addendum V2 §1)

**Context.** Quran, audio and content lived in unrelated tables with no common identity, so cross-module references, relationships and history had nothing stable to point to.

**Decision.** Every knowledge item is an entity with a permanent id `<kind>:<key>` in `entities`; kinds are registered with their owning module. Domain tables keep the data and reference the entity id (or derive it deterministically). References, relationships, versions and editorial state attach to entity ids. One `person` kind serves all roles of people to avoid duplicates.

**Consequences.** One identity per item across modules; ~6,700 entity rows today. Ids are part of the public API and must never be reused.
