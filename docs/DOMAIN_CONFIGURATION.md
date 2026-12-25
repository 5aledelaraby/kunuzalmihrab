# Domain configuration — kunuzalmihrab.com

| Address                             | Behaviour                                                                              |
| ----------------------------------- | -------------------------------------------------------------------------------------- |
| `https://kunuzalmihrab.com`         | Canonical. All canonical tags, hreflang, sitemaps, Open Graph URLs and JSON-LD use it. |
| `https://www.kunuzalmihrab.com/…`   | 301 to the same path on `https://kunuzalmihrab.com` (`apps/api/src/site.ts`).          |
| `https://kunuzalmihrab.com/`        | 301 to `/ar` (Arabic is the default locale).                                           |
| `http://…`                          | To HTTPS by Cloudflare's "Always Use HTTPS"; HSTS is sent by the site (`_headers`).    |
| `https://staging.kunuzalmihrab.com` | Not set up. Planned as a private preview behind Cloudflare Access.                     |

- **Registrar and DNS:** Cloudflare (bought 2026-12-09). The Workers custom domains in `apps/api/wrangler.production.jsonc` created the DNS records for `kunuzalmihrab.com` and `www`.
- **Security headers:** CSP, HSTS, X-Frame-Options and others are written at build time (`apps/website/astro.config.mjs`). The CSP's `connect-src` is the API origin of that build.
- **API:** served by the same Worker under `/v1` on the same origin (`apps/api/wrangler.production.jsonc`), so there is no separate API host and no cross-origin requests. Production database: D1 `kunuz-al-mihrab-production`.
- **Email:** no mail is sent from the domain. Owner checklist (SPF `v=spf1 -all`, DMARC `p=reject`): [operations.md](operations.md).
- **Publishing:** a merge to `main` publishes by itself through Cloudflare Workers Builds (since 2026-12-24, #60): [AGENTS.md](../AGENTS.md#how-a-change-goes-live). The workflow "Deploy production" does the same by hand and is not needed for a normal change.
- **What production shows:** by owner decision (2026-12-09), licence-pending content without scholarly review. The switches, what is shown because of them, and how to turn the gate on: [licence-gate.md](licence-gate.md).
