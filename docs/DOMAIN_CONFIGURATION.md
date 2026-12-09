# Domain configuration — kunuzalmihrab.com

| Address                             | Behaviour                                                                              |
| ----------------------------------- | -------------------------------------------------------------------------------------- |
| `https://kunuzalmihrab.com`         | Canonical. All canonical tags, hreflang, sitemaps, Open Graph URLs and JSON-LD use it. |
| `https://www.kunuzalmihrab.com/…`   | 301 to the same path on `https://kunuzalmihrab.com` (`apps/api/src/site.ts`).          |
| `https://kunuzalmihrab.com/`        | 301 to `/ar` (Arabic is the default locale).                                           |
| `http://…`                          | To HTTPS by Cloudflare's "Always Use HTTPS"; HSTS is sent by the site (`_headers`).    |
| `https://staging.kunuzalmihrab.com` | Private preview behind Cloudflare Access; never indexed.                               |

- **Registrar and DNS:** Cloudflare (bought 2026-12-09). The Workers custom domains in `apps/website/wrangler.jsonc` create the DNS records for `kunuzalmihrab.com` and `www` on the first deploy.
- **Security headers:** CSP, HSTS, X-Frame-Options and others are written at build time (`apps/website/astro.config.mjs`). The CSP's `connect-src` is the API origin of that build.
- **API:** served by the same Worker under `/v1` on the same origin (`apps/api/wrangler.production.jsonc`), so there is no separate API host and no cross-origin requests. Production database: D1 `kunuz-al-mihrab-production`.
- **Email:** no mail is sent from the domain. Owner checklist (SPF `v=spf1 -all`, DMARC `p=reject`): [operations.md](operations.md).
- **Deploying:** GitHub → Actions → "Deploy production" → Run workflow. It needs the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets (permissions listed in the workflow file). It checks the build before deploying and the live site after.
- **What production shows:** by owner decision (2026-12-09), licence-pending content without scholarly review. Switches: `MIHRAB_PUBLISH_PENDING` in `.github/workflows/deploy-production.yml` (website build) and `ALLOW_UNVERIFIED_LICENSES` + `PUBLISH_PENDING_IN_PRODUCTION` in `apps/api/wrangler.production.jsonc` (API). Set them to `false` to go back to verified-and-reviewed only.
