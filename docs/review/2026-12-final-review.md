# Final review before data approval or deployment (2026-12-09)

The full report (Arabic) is the shared document "مِحراب — تقرير المراجعة الشاملة". This file lists
what changed in the repository and where the evidence is.

## Evidence (regenerate locally)

| Evidence                                                    | Command                           | Output                                |
| ----------------------------------------------------------- | --------------------------------- | ------------------------------------- |
| Entity report per kind (complete / documented / incomplete) | `pnpm review:entities`            | `reports/review/entities.{json,md}`   |
| Full check (typecheck, lint, 261 tests, data gates)         | `pnpm check`                      | `reports/review/check.log`            |
| Browser tests (80)                                          | `pnpm test:e2e`                   | `reports/review/e2e.log`              |
| Tamper attempts on the D1 engine                            | `wrangler d1 execute --local`     | `reports/review/d1-local-attacks.txt` |
| Database verification                                       | `pnpm db:verify [-- file.sqlite]` | `reports/review/d1-local-verify.txt`  |
| Local latency                                               | see report                        | `reports/review/perf-local.txt`       |

`reports/` is git-ignored; rerun the commands to regenerate.

## Changes

- Migration `0008_approval_tracks.sql` (additive): reviewers and credentials, owner approvals, two review
  tracks, quorum per current version enforced in SQL, status only through recorded decisions, no
  self-approval, version lock after approval, policy tables changeable only by migration, hash chains on
  `editorial_reviews`, `audit_events`, `owner_approvals`; no delete of verses or surahs; editions start as draft.
- `@mihrab/editorial`: approvals counted per track and discipline; `chainHash` / `verifyChain`.
- `@mihrab/database`: `EditorialRepository.approve()`, `ReviewerRegistry`, `chainedInserts`, `verifyChains`,
  `verifyDatabaseIntegrity`, migration safety now flags `DROP TRIGGER`, writes to protected tables and
  weakening PRAGMAs; licence gate on entity, relations, paths, suggestions and surah metadata (secure by default).
- `scripts/verify-db.ts` (`pnpm db:verify`), `scripts/review/entity-report.ts` (`pnpm review:entities`).
- Quran edition entities now carry Arabic and English display names.
- Tests: adversarial database suite, API security suite, Unicode tampering of imports.

## Not done (needs the owner or external parties)

Licensed Quran text source (R17), translation and MP3Quran permissions, Cloudflare account and domain,
credentialed reviewers, Addendum V3 (not received).

## Follow-up after the owner's notes (2026-12-09)

- `data/licence-register.json` + `pnpm data:register` (quality gate: every data file registered and unchanged).
- Production display of a Quran edition needs its `quran_text` review item published (editorial + scholarly);
  owner import, licence or deployment approvals alone show nothing. Production site builds ask the
  production API which editions are published and fail closed.
- `db:verify` recomputes the derived search index and supports external chain anchors
  (`--anchor` to print, `--anchors <file>` to check).
- [quran-source-options.md](quran-source-options.md): Content Sync vs Tanzil, the 2026-12-16 deadline, migration plan.
- Tests: 264 unit/integration, 80 end-to-end, all passing.
