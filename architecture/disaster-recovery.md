# Disaster recovery plan

> Written on 2026-12-09, before the site opened. For a bad change today: revert its commit on `main`, and Cloudflare publishes the site as it was ([AGENTS.md](../AGENTS.md#undoing-a-change)). The nightly export and the drills below are not set up.

Status: **designed**; the backup jobs and drills need the Cloudflare account (blocked). Targets are proposed for the current scale and need the owner's approval.

## What must survive

| Asset                                          | Source of truth                                                              | Recovery path                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------- |
| Reference data (Quran, reciters)               | `data/` in git and in the private `kunuzalmihrab-data` (checksummed, locked) | Rebuild D1: migrations + `pnpm db:seed:generate` + seed |
| Code and configuration                         | git (public repository)                                                      | Redeploy from a tag                                     |
| Editorial content, reviews, audit log (future) | D1 production                                                                | D1 Time Travel / nightly export                         |
| User data (future accounts)                    | D1 production                                                                | D1 Time Travel / nightly export                         |
| Secrets                                        | Cloudflare secrets (`wrangler secret`), never in git                         | Re-issue from the owner's account                       |

## Objectives (proposed)

| Item                                          | Target                                                |
| --------------------------------------------- | ----------------------------------------------------- |
| RPO (max data loss) — editorial and user data | 24 h with nightly export; minutes with D1 Time Travel |
| RTO (time to restore service) — reading site  | 1 h (static site redeploy)                            |
| RTO — API and search                          | 4 h (D1 restore or rebuild from `data/`)              |

## Backups (to configure)

- D1 Time Travel (point-in-time restore; retention per Cloudflare plan).
- ~~Nightly `wrangler d1 export` of the whole database~~ — **does not work**: export refuses databases with FTS5 virtual tables (verified 2026-12-09, review). Instead: nightly per-table export (`wrangler d1 export --table <t> --no-schema`, verified locally) to an R2 bucket, 30-day retention, monthly copies kept 12 months.
- After any restore: `pnpm db:verify -- <file>` (protection triggers, edition checksums vs `canonical.lock.json`, decision hash chains). Restoring editorial tables row by row meets the protection triggers by design; a replaying restore tool is designed, not implemented.
- Weekly restore drill into a scratch database; the quality report must pass on the restored copy.

## Restore procedures

1. **Bad deploy:** `wrangler rollback` (Workers) to the previous version; static site: redeploy the previous build artifact.
2. **Bad migration:** migrations are forward-only and destructive changes are guarded; restore D1 to the timestamp before the migration (Time Travel), then deploy the fixed migration.
3. **Corrupted reference data:** the canonical lock and quality report fail; revert `data/` in git, re-seed.
4. **Lost database:** create D1, apply migrations, seed from `data/`, restore the latest export for editorial/user tables, run the quality report, switch the binding.
5. **Provider outage (Quran.com, MP3Quran):** the site keeps working from stored data; audio playback degrades with clear errors; imports wait.

## Safe migration strategy

Forward-only migrations; destructive statements require `-- mihrab:destructive guarded` and an emptiness guard (checked by tests); on populated tables use expand → migrate data (reviewed) → contract over separate releases, never a drop-and-recreate.
