# Religious content governance

Policy: [docs/editorial-policy.md](../docs/editorial-policy.md). Implementation: `packages/editorial`, `packages/database/src/editorial-repository.ts`, migration 0004.

## States

`draft` · `imported` · `unverified` · `under_review` · `reviewed` · `approved` · `published` · `corrected` · `archived` · `deprecated`

The addendum's list is canonical; `deprecated` is kept from the original brief; the original `awaiting_verification` maps to `unverified` (audit conflict C1 — owner to confirm). Allowed transitions are in `TRANSITIONS` (**proposed**, awaiting approval).

## Review requirements per content type (configurable)

| Type         | Required fields                                   | Required checks                      | Notes                                              |
| ------------ | ------------------------------------------------- | ------------------------------------ | -------------------------------------------------- |
| quran_text   | edition, dataset_checksum, source                 | quran_text_integrity, canonical_lock | authoritative dataset provenance                   |
| hadith       | collection, reference, grading_attribution        | hadith_reference                     | narrator information recommended "where available" |
| tafsir       | tafsir_source, author, edition, precise_reference | verse_reference                      |                                                    |
| fiqh         | school_or_scholar_attribution, disagreement       | —                                    | ruling standing recommended                        |
| fatwa        | issuer, issued_date, source, scope                | —                                    |                                                    |
| historical   | source_classification                             | —                                    | uncertainty recommended                            |
| supplication | source                                            | —                                    | grading and repeat-count source recommended        |
| article      | references                                        | —                                    |                                                    |

Every type also requires a primary reference to an authoritative source and N independent human approvals (`requiredHumanApprovals`, default 1 — **owner to set per type**; multiple reviewers supported).

## Enforcement

| Rule                                                                                | Code                                                                   | Database                                            |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------- |
| Only allowed transitions                                                            | `canTransition`                                                        | —                                                   |
| Only humans review, verify, approve, publish, correct, archive                      | `validateDecision`, `HUMAN_ONLY`                                       | `editorial_reviews` CHECK on `actor_type`           |
| Separation of duties: the author's approval never counts; the author cannot approve | `independentApprovers`, `EditorialRepository.transition`               | —                                                   |
| Approval gate: fields, checks, authoritative primary, approvals                     | `approvalGate`                                                         | —                                                   |
| Publish gate: + state `approved`, verified licences                                 | `publishGate`                                                          | —                                                   |
| Immutable decisions and versions                                                    | —                                                                      | triggers on `editorial_reviews`, `content_versions` |
| Audit                                                                               | every transition writes `audit_events` (append-only) in the same batch | triggers                                            |
| Reviewer assignments, editorial queues                                              | `assign`, `queue`                                                      | `review_assignments`                                |
| Version comparison                                                                  | `diffLines`                                                            | —                                                   |

Every gate result carries the note: _automated checks confirm structure and consistency only; they do not establish religious authenticity._ AI assistance is recorded with `actor_type = 'ai_assistant'` and content nature `ai_assisted_discovery`; it can draft and submit, never review or approve.

## Status

Implemented and tested (`@mihrab/editorial` and database suites). Admin UI and authenticated API: designed, not implemented (blocked on Cloudflare Access setup).
