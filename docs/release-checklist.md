# Release checklist

Production releases need the owner's explicit approval (brief rule 20).

## Before every release

- [ ] `pnpm check` passes (typecheck, lint, unit/integration tests, data integrity gate).
- [ ] `pnpm --filter @mihrab/api db:local:reset && pnpm --filter @mihrab/website build && pnpm test:e2e` passes (desktop + mobile).
- [ ] `pnpm data:verify`: no failed cross-checks; review items acknowledged.
- [ ] Licence gate: production shows `pending` sources (the gate is off, [licence-gate.md](licence-gate.md)). A new source in this release: its terms are read and its status recorded.
- [ ] New migrations tested on a copy of production data; rollback plan written.
- [ ] Content changes passed editorial review (status `approved`, reviewer recorded).
- [ ] No secrets in the diff; dependencies audited.
- [ ] Changelog and docs updated.

## Deploy (after approval)

1. GitHub → Actions → **Deploy private preview** → Run workflow (staging.kunuzalmihrab.com, behind Cloudflare Access).
2. Smoke test the preview: `/v1/health`, a surah page, search, audio playback, `/sources`.
3. GitHub → Actions → **Deploy production** → Run workflow. It runs the full check, builds, checks the build, migrates and (when empty) seeds the production database, deploys, then checks the live site.
4. Verify production: health, a surah page, search, robots allows indexing, sitemap reachable.

## After

- [ ] Watch logs and error rates for 24 h.
- [ ] Record the release in the changelog with the deploy result.
