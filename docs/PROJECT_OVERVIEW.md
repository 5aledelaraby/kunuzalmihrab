# Project overview — كنوز المحراب · Kunuz Al Mihrab

A comprehensive Quranic and Islamic knowledge platform at <https://kunuzalmihrab.com>, Arabic first and multilingual, where every text is traceable to its source and religious content is published only after editorial and scholarly review.

| Part                                                 | Where                    | Notes                                                                           |
| ---------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------- |
| Website                                              | `apps/website`           | Astro static site with React islands; Arabic and English                        |
| API                                                  | `apps/api`               | Hono on Cloudflare Workers, D1 database, OpenAPI                                |
| Knowledge, Quran, hadith, search, editorial, sources | `packages/*`             | Shared libraries (`@mihrab/*`)                                                  |
| Data                                                 | `data/`                  | Datasets with provenance and a per-file licence register                        |
| Decisions and reviews                                | `docs/`, `architecture/` | Status in [status.md](status.md), risks in [risk-register.md](risk-register.md) |

**Owner decision 2026-12-09:** production shows licence-pending content (Quran text, translation, recitations, search) without waiting for licence verification or scholarly review. The switches are listed in [DOMAIN_CONFIGURATION.md](DOMAIN_CONFIGURATION.md); turning them off returns production to verified-and-reviewed only. Sources and their licence status stay listed on the Sources page.

Brand: [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md). Naming: [NAMING_CONVENTIONS.md](NAMING_CONVENTIONS.md). Domain and deploy: [DOMAIN_CONFIGURATION.md](DOMAIN_CONFIGURATION.md).
