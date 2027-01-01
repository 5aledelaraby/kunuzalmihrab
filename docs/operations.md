# Operations

## Local development

```bash
pnpm install
bash scripts/fetch-private-data.sh     # the licensed files, from the private repository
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
git diff --stat data/       # tracked files only: the licensed ones are ignored here and live in kunuzalmihrab-data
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

## Domain and publishing

A merge to `main` publishes the site through Cloudflare: [AGENTS.md](../AGENTS.md#how-a-change-goes-live). Addresses: [DOMAIN_CONFIGURATION.md](DOMAIN_CONFIGURATION.md). What runs in Cloudflare: [cloudflare.md](cloudflare.md).

To build the site locally the way production does:

```sh
bash scripts/fetch-private-data.sh && pnpm db:seed:generate
MIHRAB_ENV=production MIHRAB_PUBLISH_PENDING=true SITE_URL=https://kunuzalmihrab.com PUBLIC_API_URL=https://kunuzalmihrab.com \
  pnpm --filter @mihrab/website build
```

Owner checklist for the domain (no deploy needed): auto-renew on, registrar lock on, two-factor
authentication on the registrar and Cloudflare accounts, WHOIS privacy. Until email is set up, publish
"no mail" records so nobody can send mail as the domain: `TXT @ "v=spf1 -all"` and
`TXT _dmarc "v=DMARC1; p=reject"`.

## Private preview (staging.kunuzalmihrab.com)

> Designed in December 2026 and never set up: neither the address nor its Worker and database exist in Cloudflare.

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

## Backups and restore (to set up with the Cloudflare account)

- D1 Time Travel for point-in-time restore; test a restore to a scratch database quarterly.
- Nightly `wrangler d1 export` to R2, 30-day retention.
- `data/` here and in the private `kunuzalmihrab-data` is the source of truth for imported reference data; the database can be rebuilt from it.

## Incident basics

- `/v1/health` returns 503 when the database or Quran data is incomplete.
- Every API response carries `x-request-id`; search logs by it.
- Audio problems: check MP3Quran availability first (the player reports offline vs. missing file).
