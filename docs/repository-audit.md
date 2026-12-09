# Repository audit (2026-12-09)

## What existed before MIHRAB

| Location                        | What it is                                                                         | State                                                                 | Decision                                                                                |
| ------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| GitHub (account `5aledelaraby`) | Searched for a MIHRAB / Quran repository                                           | **None found**                                                        | MIHRAB starts as a new repository                                                       |
| `quran-site/index.html`         | Single-file Quran listening prototype (MP3Quran audio, Quran.com text)             | Working prototype, no build, no tests                                 | Kept untouched. Ideas reused: MP3Quran URL scheme, default reciter, sleep timer, resume |
| `encyclopedia/`                 | First Cloudflare Worker prototype (Hono, D1 schema, Quran import, 114 surah pages) | Working locally, single app file, no tests, no provenance enforcement | Kept untouched. Superseded by this monorepo; schema ideas carried over and extended     |

Nothing in either prototype was modified or deleted.

## Environment

- Node 22.23, pnpm 10.28, Turborepo 2, TypeScript 5.9 (strict), Vitest 5, Playwright 1.63 (Chromium), Astro 7.4, Hono, Wrangler 4 (local Workers runtime + local D1).
- Network: package registries and the three data providers (Quran.com, AlQuran.cloud, MP3Quran) reachable for imports.
- No Cloudflare account, domain, or CI runner connected in this environment.

## Verified facts used by the build

- Quran.com v4 returns 114 chapters and 6,236 verses with Uthmani and simple script, juz/hizb/rub/page/sajdah fields; one leading space exists in some Uthmani strings (stored as received).
- AlQuran.cloud confirms total and per-surah verse counts, the 30 juz start verses and 604 pages; it lists 15 sajdah verses vs 14 from Quran.com (difference: 22:77) — recorded for scholarly review.
- MP3Quran returns 244 reciters with 299 recitations across 20 riwayat (import of 2026-12-09).
