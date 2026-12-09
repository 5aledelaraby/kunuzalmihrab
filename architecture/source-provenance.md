# Source and provenance infrastructure

Policy: [docs/source-policy.md](../docs/source-policy.md). This document describes how provenance is modelled and enforced.

## Source records (`sources`)

| Field                                                                                             | Purpose                                  |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `id`, `kind` (api, dataset, book, website, institution)                                           | identity                                 |
| `title`, `title_ar`, `author`, `publisher`, `edition`, `publication_year`                         | bibliographic identity                   |
| `url`, `docs_url`, `terms_url`                                                                    | original location and terms              |
| `retrieved_at` (import date), `verified_at`, `reviewer`                                           | timeline and accountability              |
| `license_status`, `license_note`, `attribution`, `attribution_required`, `copyright_restrictions` | licensing                                |
| `authority` (authoritative, supporting, non_authoritative, unassessed)                            | whether it can support a religious claim |

Unverified web pages, search snippets and AI-generated answers are never `authoritative`; at most they are recorded as `non_authoritative` leads. AlQuran.cloud, used only for cross-checks, is recorded as `non_authoritative`.

## References (`entity_references`)

A claim can carry several references, each with a **role**:

- `primary` — the original source of the text or claim;
- `secondary` — an explanation or commentary;
- `editorial_summary` — MIHRAB's own summary.

Locators: volume, page, chapter, section, hadith number, verse reference (validated against real verse counts by the quality report), URL, access date, note, plus `claim` (which field/statement the reference supports) and `import_run_id`.

Publishing religious content requires at least one **primary reference to an authoritative source** (`hasAuthoritativePrimary`, enforced by the editorial publish gate) and verified licences for every referenced source.

## Datasets

Every imported dataset carries a manifest (sources, editions with version/script/orthography/transforms, cross-checks, review items, file checksums, `approvedBy`) and an entry in `data/import-history.jsonl`. Seeding records an `import_runs` row (status, source, approver).

## Revision history

- Content: immutable `content_versions`; editorial decisions append-only.
- Quran text: versioned editions + canonical lock ([sacred-text-integrity.md](sacred-text-integrity.md)).
- Reference data: git history of `data/` plus import history.

## Status

Implemented and tested: schema, authority/role rules, publish gate, manifests, history. Blocked: the four current sources are `pending` licence verification and `unassessed`/`non_authoritative` authority — an owner/scholar decision.
