# Project overview — كنوز المحراب · Kunuz Al Mihrab

A comprehensive Quranic and Islamic knowledge platform at <https://kunuzalmihrab.com>, Arabic first and multilingual, where every text is traceable to its source.

| Part                                                 | Where                    | Notes                                                                                                                              |
| ---------------------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| Website                                              | `apps/website`           | Astro static site; React only for the player. 19 languages, some sections Arabic and English only                                  |
| API                                                  | `apps/api`               | Hono on Cloudflare Workers, D1 database, OpenAPI                                                                                   |
| Knowledge, Quran, hadith, search, editorial, sources | `packages/*`             | Shared libraries (`@mihrab/*`)                                                                                                     |
| Data                                                 | `data/`                  | Datasets with provenance and a per-file licence register; the licensed files come from the private repository `kunuzalmihrab-data` |
| Decisions and reviews                                | `docs/`, `architecture/` | Status in [STATUS.md](../STATUS.md), risks in [risk-register.md](risk-register.md)                                                 |

**Owner decision 2026-12-09:** production shows licence-pending content (Quran text, translation, recitations, search) without waiting for licence verification or scholarly review. What that shows, the switches and how to turn the gate on: [licence-gate.md](licence-gate.md). The public Sources page names the sources, not their licence status (owner decision 2026-12-10).

Brand: [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md). Naming: [NAMING_CONVENTIONS.md](NAMING_CONVENTIONS.md). Domain and deploy: [DOMAIN_CONFIGURATION.md](DOMAIN_CONFIGURATION.md).
