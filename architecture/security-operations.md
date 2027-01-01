# Security and operations

> Written on 2026-12-09, before the site opened. The names of environments below were plans: in Cloudflare there is one Worker, `kunuz-al-mihrab`, and one database, `kunuz-al-mihrab-production` ([docs/cloudflare.md](../docs/cloudflare.md)).

## Environments and configuration

|              | development                           | staging                                                     | production                                                                          |
| ------------ | ------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| API          | `wrangler dev`, local D1              | `kunuz-al-mihrab-api-staging`, D1 `kunuz-al-mihrab-staging` | `kunuz-al-mihrab-api-production`, D1 `kunuz-al-mihrab-production`                   |
| Website      | `astro dev` / Workers runtime preview | `kunuz-al-mihrab-website-staging`                           | `kunuz-al-mihrab-website-production`                                                |
| Licence mode | pending shown with banner             | pending shown with banner                                   | **pending shown, no banner: gate off** ([licence-gate.md](../docs/licence-gate.md)) |
| Indexing     | noindex                               | noindex                                                     | index                                                                               |

Configuration is validated at startup (`apps/api/src/config.ts`, Zod). Staging/production resource ids are placeholders until the account exists (blocked).

## Secrets

None in the repository (`.dev.vars`, `.env*` ignored; CI secret scanning). Production secrets via `wrangler secret put` and GitHub environment secrets with least-privilege Cloudflare API tokens (one per environment). No secret in frontend code.

## Application security (implemented and tested)

| Area           | Measure                                                                                                                                                   |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Input          | Zod on every parameter; integer ranges; id/regex checks                                                                                                   |
| Injection      | parameterised SQL; FTS tokens quoted; LIKE escaped; trigram query quoted                                                                                  |
| Output         | Astro escaping; JSON-LD escaped; translations stripped of markup at import                                                                                |
| API headers    | CSP `default-src 'none'`, HSTS, nosniff, frame protection, CORP, referrer policy                                                                          |
| Site headers   | CSP (API origin per environment), HSTS, nosniff, `X-Frame-Options: DENY`, Permissions-Policy — generated at build, verified in e2e on the Workers runtime |
| CORS           | allow-list; no wildcard                                                                                                                                   |
| Methods        | public API read-only (405)                                                                                                                                |
| Authorization  | `requirePermission` (401/403) ready for admin routes                                                                                                      |
| Rate limiting  | binding hook → 429                                                                                                                                        |
| Errors         | generic 500 with request id; details only in logs                                                                                                         |
| Data integrity | immutable editions, decisions, versions, audit log (DB triggers)                                                                                          |
| Privacy        | no accounts, cookies or analytics; anonymous aggregated search statistics only                                                                            |

## CI security (configured; runs once a repository is connected)

| Check                             | Tool                                                                  |
| --------------------------------- | --------------------------------------------------------------------- |
| Secret scanning                   | gitleaks (`.github/workflows/security.yml`)                           |
| Static analysis                   | GitHub CodeQL (JavaScript/TypeScript)                                 |
| Dependency audit                  | `pnpm audit --prod` (fails on high/critical in the security workflow) |
| Data integrity and quality        | `pnpm data:verify` (blocking)                                         |
| Migration safety                  | database tests (blocking)                                             |
| Accessibility, functional, mobile | Playwright + axe (blocking)                                           |

## Operations

| Area                | Status                                                                                                            |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Structured logging  | Implemented: one JSON line per request with request id; errors with stack                                         |
| Health checks       | Implemented: `/v1/health` (database, data completeness)                                                           |
| Data freshness      | Implemented: `/v1/datasets`                                                                                       |
| Metrics             | Designed: Workers Analytics Engine (request rate, latency percentiles, 4xx/5xx, search latency, zero-result rate) |
| Error monitoring    | Designed: Workers observability/Logpush to an error tracker; alert on 5xx rate > 1 % for 5 min                    |
| Provider health     | Implemented as on-demand check (`data:quality --check-media`); scheduled Worker designed                          |
| Deployment rollback | `wrangler rollback`; previous static build — see [disaster-recovery.md](disaster-recovery.md)                     |
| Migration controls  | forward-only, guarded destructive changes, tested on a seeded copy before deploy                                  |
| Backups and restore | Designed (needs account) — [disaster-recovery.md](disaster-recovery.md)                                           |

## Before production (open)

Remove `'unsafe-inline'` for scripts (hash the pre-paint script); create the rate-limit binding; enable WAF managed rules and bot protection on the API; Access + MFA for admin; first restore drill.
