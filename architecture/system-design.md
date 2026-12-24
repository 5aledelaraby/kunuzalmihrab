# System design

MIHRAB (مِحراب) is an Arabic-first, multilingual Islamic knowledge platform. This document describes the system as it is built today and how it grows. Decisions with lasting consequences are recorded as ADRs in [`docs/adr`](../docs/adr).

## Principles in force

- **Sacred text is data, never generated.** Quran text enters only through importers that store it exactly as received, cross-check it against an independent source and checksum it ([religious-content-governance.md](religious-content-governance.md)).
- **Licence gate.** Content whose source licence is not verified is refused by the API (`451`) and left out of the pages where the gate is on. In production the owner has switched it off: [licence-gate.md](../docs/licence-gate.md).
- **One implementation per rule.** Domain logic lives in packages and is shared by the API, the website and tooling.
- **Fail loudly.** Typed errors, problem documents, structured logs; no silent fallbacks.

## Components

```mermaid
flowchart LR
  subgraph External["External providers (adapters in packages/sources)"]
    QC[Quran.com API v4]
    AQC[AlQuran.cloud API]
    MP3[MP3Quran API v3]
  end
  subgraph Build["Import & build (Node)"]
    IMP[scripts/import-data.ts] --> DATA[(data/ — JSON + manifest + sha256)]
    DATA --> VER[scripts/verify-data.ts<br/>integrity gate]
    DATA --> SEED[scripts/generate-seed.ts]
    DATA --> WEB[apps/website<br/>Astro static build]
  end
  QC --> IMP
  AQC -->|cross-check only| IMP
  MP3 --> IMP
  subgraph Cloudflare
    STATIC[Static assets<br/>~2,000 pages]
    API[apps/api<br/>Hono Worker]
    D1[(D1 / SQLite + FTS5)]
    CACHE[(Edge cache)]
  end
  SEED --> D1
  WEB --> STATIC
  API --> D1
  API --> CACHE
  Browser((Reader)) --> STATIC
  Browser -->|search| API
  Browser -->|audio stream| MP3CDN[MP3Quran servers]
```

| Part                     | Technology                              | Responsibility                                                                                      |
| ------------------------ | --------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `apps/website`           | Astro 7 (static output) + React islands | Server-rendered, indexable pages; reading UI; persistent audio player; library (bookmarks, history) |
| `apps/api`               | Cloudflare Worker, Hono, Zod            | Versioned JSON API (`/v1`): Quran, reciters, search, sources, health                                |
| `packages/database`      | D1-compatible SQL, migrations           | Schema, repositories, FTS5 search provider, seed generation                                         |
| `packages/quran`         | TypeScript, Zod                         | Quran domain model, verse references, navigation, integrity checks                                  |
| `packages/audio`         | TypeScript                              | Player state machine, MP3Quran URL rules, reciter dataset schema                                    |
| `packages/search`        | TypeScript                              | Arabic normalization, safe FTS query building, provider interface                                   |
| `packages/content`       | TypeScript, Zod                         | Provenance, licence status, editorial workflow, knowledge taxonomy                                  |
| `packages/sources`       | TypeScript, Zod                         | Typed adapters for external providers with retries and schema validation                            |
| `packages/contracts`     | Zod                                     | Versioned API request/response contracts                                                            |
| `packages/seo`           | TypeScript                              | Canonical URLs, hreflang, JSON-LD, sitemaps, robots                                                 |
| `packages/i18n`          | TypeScript                              | Locales, UI messages (ar, en), number formatting                                                    |
| `packages/design-system` | TypeScript                              | Design tokens → CSS variables; WCAG contrast checks                                                 |

## Why static pages plus an API

Quran text, surah metadata and the reciter directory change only when a new import is approved, so pages are generated at build time (≈2,000 pages in ~6 s) and served from the CDN with no database on the read path. Dynamic needs (search today; accounts, sync and editorial tools later) go through the API Worker. See [ADR-0002](../docs/adr/0002-static-site-plus-api.md).

## Request flows

- **Reading a surah:** browser → static HTML (Uthmani + simple script + translation where licensed) → progressive enhancement scripts for settings, bookmarks and reading history (local storage).
- **Listening:** play button → player island loads `/data/catalog.json` (recitations, servers, surah availability) → builds a queue → streams MP3 from MP3Quran servers. The player survives navigation (`transition:persist`).
- **Searching:** search island → `GET /v1/search` → D1 FTS5 over normalized copies → stored text returned unmodified.

## Environments

| Environment | Website                                                   | API                                                                | Licence mode                          | Indexing  |
| ----------- | --------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------- | --------- |
| development | `astro dev`/`preview`                                     | `wrangler dev` + local D1                                          | shows `pending` with banner           | `noindex` |
| staging     | Workers static assets (`kunuz-al-mihrab-website-staging`) | `kunuz-al-mihrab-api-staging` + D1 `kunuz-al-mihrab-staging`       | shows `pending` with banner           | `noindex` |
| production  | `kunuz-al-mihrab-website-production`                      | `kunuz-al-mihrab-api-production` + D1 `kunuz-al-mihrab-production` | shows `pending`, no banner (gate off) | `index`   |

Staging and production resources are not created yet: they need a Cloudflare account, the domain, and the owner's approval (rule 20).

## Observability

- API: one structured JSON log line per request (`requestId`, path, status, duration); errors logged with stack and request id; Workers observability enabled in `wrangler.jsonc`; `/v1/health` checks the database and data completeness.
- Data: every import writes a manifest with checksums, cross-check results and review items; seeds record an `import_runs` row.
- Not yet: error aggregation service, uptime checks, client error reporting (backlog).
