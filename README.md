# كنوز المحراب — Kunuz Al Mihrab

**كنوز العلم والهداية بين يديك** · <https://kunuzalmihrab.com>

A comprehensive Quranic and Islamic knowledge platform, Arabic first and multilingual: the Quran with verified text and provenance, a reciter directory and persistent audio player, Arabic-aware search, and the foundation for a scholarly encyclopedia. Built on Cloudflare (static site + Workers API + D1).

> صدقة جارية على روح جدّو — اللهم ارحمه واغفر له

## What works today

- 114 surahs, 30 juz, 604 mushaf pages in Arabic and English (≈2,000 static pages), Uthmani and simple script, English translation (dev/staging), juz/hizb/quarter markers, sajdah markers.
- Reading settings, bookmarks, reading history, continue reading, dark mode — stored on the device.
- 244 reciters / 299 recitations / 20 riwayat with filters, profiles and surah availability.
- Persistent player: queue, repeat one/all, shuffle, speed, sleep timer, resume, lock-screen controls, retry and offline recovery.
- Quran search with and without tashkeel (Arabic) and in English, exact phrase and prefix modes.
- Provenance page, licence gate, editorial workflow rules, knowledge taxonomy (28 sections).

Since Addendum V2: a unified Knowledge Core (stable ids for 7,057 entities), multi-reference provenance, religious content governance (per-type review requirements, separation of duties, human-only approval, immutable decisions), a sacred text integrity layer (versioned editions, canonical lock, database-level immutability, comparison tool), the hadith data model, a reusable ingestion pipeline (preview, named approval, rollback), a typed knowledge graph API, typo-tolerant suggestions, OpenAPI, and data quality gates. Audit: [docs/addendum-v2-audit.md](docs/addendum-v2-audit.md).

What exists, what is designed, and what is blocked: [docs/status.md](docs/status.md).

Brand and naming: [docs/BRAND_GUIDELINES.md](docs/BRAND_GUIDELINES.md), [docs/NAMING_CONVENTIONS.md](docs/NAMING_CONVENTIONS.md), [docs/BRAND_MIGRATION.md](docs/BRAND_MIGRATION.md). Domain and deployment: [docs/DOMAIN_CONFIGURATION.md](docs/DOMAIN_CONFIGURATION.md). Overview: [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md).

## Quick start

```bash
pnpm install
pnpm check                                  # typecheck, lint, tests, data integrity + lock + quality gates
pnpm data:import                            # live PREVIEW from providers (add --approve "<name>" to write)
pnpm db:seed:generate
pnpm --filter @mihrab/api db:local:reset    # local D1 with the full dataset
pnpm --filter @mihrab/api dev               # http://localhost:8787/v1/health
pnpm --filter @mihrab/website dev           # http://localhost:4321/ar
pnpm --filter @mihrab/website build && pnpm test:e2e
```

## Layout

```
apps/
  api/            Hono Worker — /v1 API (Quran, reciters, search, sources, health)
  website/        Astro static site + React islands (player, search, library)
packages/
  knowledge-core/ editorial/ ingestion/ hadith/ quran/ audio/ search/ content/ sources/ database/ contracts/ seo/ i18n/ design-system/
data/             Verified datasets with manifests (provenance, checksums, cross-checks)
scripts/          import-data · verify-data · data-lock · data-quality · compare-quran · generate-seed · taxonomy-doc
architecture/     System, domain, database, API, search, governance, security, integrations, scaling
docs/             Audit, vision, PRD, IA, taxonomy, design system, policies, roadmap, risks, backlog, ADRs
```

## Rules that the code enforces

- Quran text is imported, never generated; stored exactly as received; checksummed; cross-checked; tested byte-for-byte.
- The licence gate is **switched off in production** (owner decision 2026-12-09): kunuzalmihrab.com also shows sources whose licence is still `pending`. The switches, and what is shown because of them: [docs/licence-gate.md](docs/licence-gate.md).
- Scholarly differences are recorded for review, not silently resolved.
- Deployments to staging/production need the owner's approval.
