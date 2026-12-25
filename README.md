# كنوز المحراب — Kunuz Al Mihrab

**كنوز العلم والهداية بين يديك** · <https://kunuzalmihrab.com>

A Quranic and Islamic knowledge site, Arabic first and in 19 languages: the Quran with verified text and provenance, reciters and a persistent player, memorization and tajweed, hadith, prayer times, a library of classical books and an encyclopedia. Built on Cloudflare (static site + Workers API + D1).

**Working here, as a person or an assistant?** Read [AGENTS.md](AGENTS.md) first, then [STATUS.md](STATUS.md): how a change goes live (a merge to `main` publishes by itself), what is waiting, and what changed last.

> صدقة جارية على روح جدّو — اللهم ارحمه واغفر له

## What is on the site

- 114 surahs, 30 juz and 604 mushaf pages, Uthmani and simple script, tafsir and translations, reading settings, bookmarks, continue reading, offline reading.
- Reciters with filters, profiles and riwayat; a player that goes on from page to page: queue, repeat, speed, sleep timer, lock-screen controls, listening from any ayah.
- Memorization and «التسميع» (recitation heard by the browser), tajweed lessons and practice.
- Hadith (10 collections), 595 classical books with a reader and search, an encyclopedia of 179 topics, stories, topics, adhkar, duas, names of Allah.
- Prayer times, qibla compass, Hijri date.
- Quran search with and without tashkeel, exact phrase and prefix modes; search by voice in the lists.

Underneath: a knowledge core with stable ids, provenance for every source, versioned Quran editions with a canonical lock, data gates that stop a publish when the Quran's text changes, and an API described with OpenAPI. The design documents of December 9 are in [architecture/](architecture/) and [docs/](docs/); where one of them says something else than AGENTS.md or STATUS.md, those two are newer.

Brand and naming: [docs/BRAND_GUIDELINES.md](docs/BRAND_GUIDELINES.md), [docs/NAMING_CONVENTIONS.md](docs/NAMING_CONVENTIONS.md). Domain: [docs/DOMAIN_CONFIGURATION.md](docs/DOMAIN_CONFIGURATION.md). Overview: [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md).

## Quick start

```bash
pnpm install
bash scripts/fetch-private-data.sh           # licensed data files, from the private repository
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
data/             Datasets with manifests (provenance, checksums, cross-checks); the licensed ones are fetched
scripts/          import-data · verify-data · data-lock · data-quality · compare-quran · generate-seed · taxonomy-doc
architecture/     System, domain, database, API, search, governance, security, integrations, scaling
docs/             Known traps, Cloudflare, changes, licence gate, operations, policies, design documents, ADRs
```

## Rules that the code enforces

- Quran text is imported, never generated; stored exactly as received; checksummed; cross-checked; tested byte-for-byte.
- The licence gate is **switched off in production** (owner decision 2026-12-09): kunuzalmihrab.com also shows sources whose licence is still `pending`. The switches, and what is shown because of them: [docs/licence-gate.md](docs/licence-gate.md).
- Scholarly differences are recorded for review, not silently resolved.
- Publishing needs the owner's approval, and a merge to `main` publishes: so the approval comes before the merge.
