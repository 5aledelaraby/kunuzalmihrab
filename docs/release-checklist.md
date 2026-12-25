# Release checklist

**A merge to `main` is the release:** Cloudflare publishes it by itself ([AGENTS.md](../AGENTS.md#how-a-change-goes-live)). So the owner's explicit approval (brief rule 20) comes before the merge.

## Before every release

- [ ] `pnpm check` passes (typecheck, lint, unit/integration tests, data integrity gate).
- [ ] `pnpm --filter @mihrab/api db:local:reset && pnpm --filter @mihrab/website build && pnpm test:e2e` passes (desktop + mobile).
- [ ] `pnpm data:verify`: no failed cross-checks; review items acknowledged.
- [ ] Licence gate: production shows `pending` sources (the gate is off, [licence-gate.md](licence-gate.md)). A new source in this release: its terms are read and its status recorded.
- [ ] New migrations tested on a copy of production data; rollback plan written.
- [ ] Content changes passed editorial review (status `approved`, reviewer recorded).
- [ ] No secrets in the diff; dependencies audited.
- [ ] Docs updated.

## Release (after approval)

1. The pull request's checks are green on GitHub: `check`, `public-build`, `e2e`, `secrets`, `codeql`, `dependencies`.
2. Squash-merge it.
3. Wait for `Workers Builds: kunuz-al-mihrab` on the new commit of `main` (about 6 minutes), and one minute more.
4. Look at the live site: the page that changed, a surah page, the player playing on across pages, `/v1/health`.
5. If it is wrong: revert the commit in a new pull request and merge that.

## After

- [ ] Watch logs and error rates for 24 h.
- [ ] `e2e` on `main` is green too.
