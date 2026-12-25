# Implementation backlog

> **Plan of 9 December 2026, kept as a record.** The site is live since then, and most of what stands here as next or blocked was built in December: the domain and Cloudflare, CI, radio, tafsir, hadith, adhkar, prayer times and qibla, the Hijri date, memorization. What is waiting now: [STATUS.md](../STATUS.md).

Ordered by priority. Each item lists its definition of done.

## Owner decisions (from the Addendum V2 audit)

0. Confirm the editorial state mapping, transition table, approvals per content type and role permissions; approve (or re-run with `--approve`) the current datasets; set RPO/RTO and retention.

## Now (unblock production)

1. **Verify source licences** (owner) — record terms and attribution for the four sources; flip `license_status` with reviewer and date. _Done when_ `pnpm data:verify` reports 0 unverified sources or replacements are imported.
2. **Cloudflare setup** (owner approval) — account, domain (kunuzalmihrab.com bought 2026-12-09; addresses in docs/operations.md), D1 `kunuz-al-mihrab-staging`/`kunuz-al-mihrab-production`, rate-limit binding, replace the `REPLACE_ME` database ids. _Done when_ staging deploy passes smoke tests.
3. **CI on GitHub** — private repo (owner's account), run `.github/workflows/ci.yml`. _Done when_ green on main.
4. **CSP hashes** for the inline pre-paint script; remove `'unsafe-inline'` for scripts.
5. **Sajdah review** — reviewer decision recorded; UI updated accordingly.

## Next (Phase 3)

6. Radio: import radios with provenance, `/radio` pages, live player mode, stream health checks (scheduled Worker).
7. Recitation mirrors as fallback sources; daily audio URL sampling.
8. Search UI: surah filter, scope tabs, result pagination.
9. Playlists (on device first).

## Then (Phase 4–6)

10. Tafsir import (per-work licence check) + verse pages with tafsir.
11. Hadith data model migrations + first licensed collection with gradings and attribution.
12. Adhkar library from sourced references (no invented counts or rewards).
13. Admin app (Cloudflare Access + RBAC + editorial queues + audit viewer).
14. Accounts (passkeys/email), synced bookmarks, history, progress.
15. Prayer times & Qibla (local calculation, method per country), Hijri calendar.
16. Learning paths and memorization tracker.

## Technical

17. Lighthouse/Core Web Vitals budget in CI.
18. Visual regression tests for RTL/LTR.
19. `packages/ui` shared component library when the admin app starts.
20. Error reporting (client + Worker) and uptime monitoring.
