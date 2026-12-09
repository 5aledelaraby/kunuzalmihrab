# Domain configuration — kunuzalmihrab.com

| Address                             | Behaviour                                                                              |
| ----------------------------------- | -------------------------------------------------------------------------------------- |
| `https://kunuzalmihrab.com`         | Canonical. All canonical tags, hreflang, sitemaps, Open Graph URLs and JSON-LD use it. |
| `https://www.kunuzalmihrab.com/…`   | 301 to the same path on `https://kunuzalmihrab.com` (`apps/website/worker.ts`).        |
| `https://kunuzalmihrab.com/`        | 301 to `/ar` (Arabic is the default locale).                                           |
| `http://…`                          | To HTTPS by Cloudflare's "Always Use HTTPS"; HSTS is sent by the site (`_headers`).    |
| `https://staging.kunuzalmihrab.com` | Private preview behind Cloudflare Access; never indexed.                               |

- **Registrar and DNS:** Cloudflare (bought 2026-12-09). The Workers custom domains in `apps/website/wrangler.jsonc` create the DNS records for `kunuzalmihrab.com` and `www` on the first deploy.
- **Security headers:** CSP, HSTS, X-Frame-Options and others are written at build time (`apps/website/astro.config.mjs`). The CSP's `connect-src` is the API origin of that build.
- **API:** not deployed in production yet. When it is, it will serve under `/v1` on the same origin, so there is no separate API host and no cross-origin requests. `ALLOWED_ORIGINS` for production is `https://kunuzalmihrab.com`.
- **Email:** no mail is sent from the domain. Owner checklist (SPF `v=spf1 -all`, DMARC `p=reject`): [operations.md](operations.md).
- **Deploying:** GitHub → Actions → "Deploy production" → Run workflow. It needs the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets (permissions listed in the workflow file). It checks the build before deploying and the live site after.
