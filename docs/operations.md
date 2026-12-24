# Operations

## Local development

```bash
pnpm install
pnpm data:verify                       # integrity gate on data/
pnpm db:seed:generate                  # data/ → packages/database/seed/*.sql
pnpm --filter @mihrab/api db:local:reset   # migrations + seed into local D1
pnpm --filter @mihrab/api dev          # API on http://localhost:8787
pnpm --filter @mihrab/website dev      # site on http://localhost:4321 (dev server)
pnpm --filter @mihrab/website build && pnpm --filter @mihrab/website preview   # built site on the Workers runtime
```

## Refreshing data

```bash
pnpm data:import            # Quran + reciters from providers (fails closed)
pnpm data:verify
git diff --stat data/       # review what changed before committing
pnpm db:seed:generate
```

A data refresh is a content change: review the diff, keep review items, and get approval before deploying.

## Environment variables

| Variable                        | Where         | Meaning                                                                             |
| ------------------------------- | ------------- | ----------------------------------------------------------------------------------- |
| `ENVIRONMENT`                   | API           | development / staging / production                                                  |
| `ALLOW_UNVERIFIED_LICENSES`     | API           | show `pending` sources; in production only together with the next one               |
| `PUBLISH_PENDING_IN_PRODUCTION` | API           | `true` now: production shows `pending` sources ([licence-gate.md](licence-gate.md)) |
| `MIHRAB_PUBLISH_PENDING`        | website build | the same for the website's production build; `true` now                             |
| `ALLOWED_ORIGINS`               | API           | CORS allow-list                                                                     |
| `MIHRAB_ENV`                    | website build | development / staging / production                                                  |
| `MIHRAB_ALLOW_UNVERIFIED`       | website build | `false` to hide pending sources outside production                                  |
| `SITE_URL`, `PUBLIC_API_URL`    | website build | canonical site URL; API base URL                                                    |

## Domain: kunuzalmihrab.com

Bought by the owner on 2026-12-09. Addresses (configured in the `wrangler.jsonc` files; active only
after an approved deploy):

| Address                                 | Serves                                                     |
| --------------------------------------- | ---------------------------------------------------------- |
| `https://kunuzalmihrab.com`             | website, production (canonical)                            |
| `https://www.kunuzalmihrab.com`         | redirect (301) to the apex — Cloudflare redirect rule      |
| `https://api.kunuzalmihrab.com`         | API, production                                            |
| `https://staging.kunuzalmihrab.com`     | website, staging (noindex; protect with Cloudflare Access) |
| `https://staging-api.kunuzalmihrab.com` | API, staging (one level deep so Universal SSL covers it)   |

Production website build:

```sh
MIHRAB_ENV=production SITE_URL=https://kunuzalmihrab.com PUBLIC_API_URL=https://api.kunuzalmihrab.com \
  pnpm --filter @mihrab/website build
```

The build shows Quran text only for editions the production API lists as published (fails closed).

Owner checklist for the domain (no deploy needed): auto-renew on, registrar lock on, two-factor
authentication on the registrar and Cloudflare accounts, WHOIS privacy, add the zone to Cloudflare
(change nameservers if bought elsewhere). Until email is set up, publish "no mail" records so nobody
can send mail as the domain: `TXT @ "v=spf1 -all"` and `TXT _dmarc "v=DMARC1; p=reject"`.

## Private preview (staging.kunuzalmihrab.com)

Shows everything, licence-pending content included, to the owner only. One Worker serves the
site and the API (`/v1`) on one hostname (`apps/api/wrangler.preview.jsonc`), deployed by the
manual workflow **Deploy private preview** (`.github/workflows/deploy-preview.yml`), which:
runs `pnpm check`; refuses to deploy unless a Cloudflare Access application protects the
hostname; creates the D1 database `kunuz-al-mihrab-preview` once, migrates it and seeds it only
when empty; deploys; then takes the preview down if it answers without a login.

Owner setup, once:

1. Cloudflare → Zero Trust → choose a team name and the Free plan.
2. Zero Trust → Access → Applications → Add → Self-hosted: domain `staging.kunuzalmihrab.com`,
   policy Allow → Emails → the owner's email.
3. Cloudflare → My Profile → API Tokens → Create: permissions in the workflow header; copy the
   token and the Account ID.
4. GitHub repository (private) → Settings → Secrets and variables → Actions: add
   `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
5. GitHub → Actions → Deploy private preview → Run workflow.

The preview database holds Quran Foundation content: it falls under the same one-week limit
(R17) and must be emptied or re-obtained through Content Sync by 2026-12-16.

## Backups and restore (to set up with the Cloudflare account)

- D1 Time Travel for point-in-time restore; test a restore to a scratch database quarterly.
- Nightly `wrangler d1 export` to R2, 30-day retention.
- `data/` in git is the source of truth for imported reference data; the database can be rebuilt from it.

## Incident basics

- `/v1/health` returns 503 when the database or Quran data is incomplete.
- Every API response carries `x-request-id`; search logs by it.
- Audio problems: check MP3Quran availability first (the player reports offline vs. missing file).
