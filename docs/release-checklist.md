# Release checklist

Production releases need the owner's explicit approval (brief rule 20).

## Before every release

- [ ] `pnpm check` passes (typecheck, lint, unit/integration tests, data integrity gate).
- [ ] `pnpm --filter @mihrab/api db:local:reset && pnpm --filter @mihrab/website build && pnpm test:e2e` passes (desktop + mobile).
- [ ] `pnpm data:verify`: no failed cross-checks; review items acknowledged.
- [ ] Every source displayed in production has `license_status = verified` (production enforces this anyway — confirm nothing important is unexpectedly hidden).
- [ ] New migrations tested on a copy of production data; rollback plan written.
- [ ] Content changes passed editorial review (status `approved`, reviewer recorded).
- [ ] No secrets in the diff; dependencies audited.
- [ ] Changelog and docs updated.

## Deploy (after approval)

1. `wrangler d1 migrations apply DB --env staging --remote` → seed if data changed.
2. `wrangler deploy --env staging` (API) and deploy the website build to staging.
3. Smoke test staging: `/v1/health`, a surah page, search, audio playback, `/sources`.
4. Repeat for production with `--env production`; build the website with `MIHRAB_ENV=production SITE_URL=https://<domain> PUBLIC_API_URL=https://api.<domain>`.
5. Verify production: health, licence mode `verified_only`, robots allows indexing, sitemap reachable.

## After

- [ ] Watch logs and error rates for 24 h.
- [ ] Record the release in the changelog with the deploy result.
