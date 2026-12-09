# ADR-0011: Every relationship has a basis; structural ones are derived

**Status:** accepted · 2026-12-09 (Addendum V2 §7)

**Decision.** Stored relationships require a source reference or an editorial review (DB CHECK); predicates declare allowed kinds and required basis; `part_of` and `belongs_to` are derived from domain tables and never stored. No relationship is generated to make the platform look connected. Replaces `entity_relationships` (guarded migration).

**Consequences.** The graph is sparse until reviewed content exists — by design.
