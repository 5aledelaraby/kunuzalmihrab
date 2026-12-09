# Knowledge graph and relationship engine

## Predicates

`explains`, `references`, `narrated_by`, `authored_by`, `translated_from`, `related_to`, `discusses`, `belongs_to`, `part_of`, `cites`, `contrasts_with`, `has_variant`, `has_commentary`, `associated_with_event` — defined in `packages/knowledge-core/src/predicates.ts` with Arabic/English labels and inverses, allowed subject and object kinds, and the **basis** each requires:

| Basis                 | Meaning                                            | Predicates                                                                                      |
| --------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `source`              | a stored edge must cite an `entity_references` row | narrated_by, translated_from, cites, has_variant, has_commentary                                |
| `source_or_editorial` | a reference or a recorded editorial review         | explains, references, authored_by, related_to, discusses, contrasts_with, associated_with_event |
| `structural`          | derived from domain data, never stored as a claim  | part_of, belongs_to                                                                             |

## Storage

`relationships` (migration 0004): subject/object are entity ids (FK), predicate CHECK, `basis` + `reference_id`/`review_id` (CHECK that the basis is present), status (`unverified` → `approved` → `archived`), unique edge, no self-loops, `import_run_id` for rollback. `validateRelationship` enforces kinds and basis before insert.

## Retrieval

| API                                                                    | Returns                                                                                   |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `GET /v1/knowledge/entity?id=`                                         | identity, module, labels, status, references (role, source, authority, licence, locator)  |
| `GET /v1/knowledge/relations?id=&predicate=&direction=&limit=&offset=` | stored + structural edges, each with `basis` and `basisDetail`, inverse labels, paginated |
| `GET /v1/knowledge/paths?from=&to=&maxDepth=`                          | shortest paths (BFS, depth ≤ 4, bounded visits)                                           |

The data model supports future graph visualisation (nodes = entities, edges = relations with basis).

## Rule

No relationship is generated to make the platform look connected. Today the graph contains only structural edges derived from the Quran and reciter datasets; sourced edges arrive with tafsir, hadith and encyclopedia content after editorial review.

## Status

Implemented and tested (knowledge-core 9 tests, repository and API tests).
