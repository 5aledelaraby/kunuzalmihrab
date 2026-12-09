# Editorial verification policy

Rules come from the MIHRAB brief (§5, §6, §11, §19). Anything marked **PROPOSED** is an implementation choice awaiting the owner's approval.

**Owner decision 2026-12-09:** the public site (kunuzalmihrab.com) shows the current Quran text, translation and recitations without waiting for scholarly review or licence verification. The review workflow below still exists and still governs what counts as "reviewed"; production simply does not wait for it. See [DOMAIN_CONFIGURATION.md](DOMAIN_CONFIGURATION.md) for the switches.

## Rules (from the brief)

- Never invent religious information, fabricate citations, or publish unverified religious material.
- AI may assist with indexing, summarization, translation drafts and search. It must not invent or certify rulings, hadith authenticity, Quranic text or scholarly attributions. An AI-generated answer is never presented as a fatwa.
- Clearly distinguish verified reference content, editorial explanations and AI-assisted discovery.
- Represent legitimate scholarly differences accurately; never misrepresent a school or scholar; do not present disputed rulings as unanimous. Distinguish consensus, majority positions, school-specific positions, individual opinions, contemporary fatwas and questions requiring a qualified scholar.
- Separate established historical facts from disputed reports.
- Do not invent reward claims or repeat counts for supplications.
- Do not issue qualifications or certificates implying scholarly authorization.
- No thin or near-duplicate pages, fake biographies, fake references, or automatically published religious articles.
- Never publish a Quran or hadith record that fails mandatory integrity checks.
- Owner approval before publishing content that has not passed editorial verification.

## Editorial states

Canonical list (Addendum V2 §3, plus `deprecated` kept from the original brief):

`draft` · `imported` · `unverified` · `under_review` · `reviewed` · `approved` · `published` · `corrected` · `archived` · `deprecated`

The original brief's `awaiting_verification` maps to `unverified` — **owner to confirm** (audit conflict C1).

## Rules added by Addendum V2

- Review requirements are configurable by content type (Quran text, hadith, tafsir, fiqh, fatwa, historical) — see `architecture/religious-content-governance.md`.
- Multiple reviewers are supported; the number of required approvals per type is the owner's decision (default 1).
- Separation of duties: an author cannot approve their own item.
- Important editorial decisions are immutable records.
- Automated validation never implies religious authenticity; AI assistance is distinguished from human scholarly review.
- High-impact changes should be reversible (immutable versions allow republishing an earlier version).

## Publish gate (implemented)

`publishGate()` (`packages/editorial`) refuses publication unless: state is `approved`; every required field and check for the content type is satisfied; at least one primary reference to an authoritative source; every referenced source licence `verified`; the required number of independent human approvals (the author's own does not count). Enforced again by `EditorialRepository` and database constraints.

## PROPOSED — state transitions (implemented in `TRANSITIONS`, awaiting approval)

| From         | Allowed to                                         |
| ------------ | -------------------------------------------------- |
| draft        | unverified, archived                               |
| imported     | unverified, archived                               |
| unverified   | under_review, draft (correction request), archived |
| under_review | reviewed, draft, unverified                        |
| reviewed     | approved, under_review                             |
| approved     | published, under_review                            |
| published    | corrected, archived, deprecated                    |
| corrected    | under_review                                       |
| deprecated   | archived                                           |
| archived     | —                                                  |

## PROPOSED — role permissions (not seeded in the database until approved)

| Permission                      | author | reviewer | editor | admin | operator |
| ------------------------------- | ------ | -------- | ------ | ----- | -------- |
| content.create / edit / submit  | ✓      |          | ✓      |       |          |
| content.review (verify sources) |        | ✓        | ✓      |       |          |
| content.approve                 |        |          | ✓      |       |          |
| content.publish / deprecate     |        |          | ✓      | ✓     |          |
| sources.manage                  |        |          | ✓      | ✓     |          |
| data.import                     |        |          |        | ✓     | ✓        |
| users.manage / roles.manage     |        |          |        | ✓     |          |
| audit.read                      |        |          | ✓      | ✓     | ✓        |
| system.operate                  |        |          |        |       | ✓        |

**PROPOSED:** religious rulings and hadith gradings require a reviewer with recognised qualifications (the owner decides who qualifies). (Separation of duties is now a rule from Addendum V2.)

## Approval tracks (review 2026-12, enforced in migration 0008)

Three kinds of approval are kept apart in the database:

| Kind             | Who                                                                     | Approves                                                                                           | Recorded in                            |
| ---------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Owner approval   | the registered project owner                                            | datasets, source licences, policy, deployment, paid services, irreversible changes — never content | `owner_approvals` (hash-chained)       |
| Editorial review | a reviewer with an active editorial credential                          | completeness, sources, wording, presentation                                                       | `editorial_reviews`, track `editorial` |
| Scholarly review | a reviewer with an active scholarly credential in a matching discipline | religious correctness                                                                              | `editorial_reviews`, track `scholarly` |

Rule from the owner (2026-12): **the owner's personal approval is never a scholarly approval**; the owner's identity cannot hold a scholarly credential.

**PROPOSED** (awaiting the owner): 1 editorial + 1 scholarly approval for every content type; disciplines per type (Quran → quran; hadith → hadith; tafsir → tafsir or quran; fiqh and fatwa → fiqh; supplication → hadith or fiqh; historical → seerah_history; article → any); one person counts once across tracks; any registered person other than the reviewer may record a credential after checking its evidence; a revoked credential stops counting but does not unpublish content by itself.

## Open review items

| Item             | Detail                                                                                                    | Needed                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Sajdah positions | Quran.com lists 14 prostration verses; AlQuran.cloud lists 15 (adds 22:77). Schools differ on the number. | A qualified reviewer decides how to present the positions (e.g. show 22:77 with an attributed note). |
