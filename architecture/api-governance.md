# API and integration governance

## Conventions

| Topic          | Rule                                                                                                                      | Status                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Versioning     | `/v1` prefix; additive changes only; breaking changes create `/v2`, both run during migration                             | Implemented                                            |
| Schemas        | Request and response contracts in `packages/contracts` (Zod); contract tests parse every response                         | Implemented and tested                                 |
| Documentation  | `GET /v1/openapi.json` (OpenAPI 3.1) generated from the same contracts; a test fails if a served route is missing from it | Implemented and tested                                 |
| Envelope       | `{ data, meta: { apiVersion, licenseMode } }`                                                                             | Implemented                                            |
| Errors         | RFC 9457 problem documents with `requestId`; 400 / 401 / 403 / 404 / 405 / 429 / 451 / 500 / 503                          | Implemented and tested                                 |
| Pagination     | `limit` + `offset`, responses include `total` and `nextOffset` (null on the last page)                                    | Implemented (reciters, relations, search)              |
| Filtering      | explicit, validated parameters (`riwayah`, `surah`, `predicate`, `direction`, `kinds`)                                    | Implemented                                            |
| Sorting        | explicit enums (`sort=relevance                                                                                           | mushaf`)                                               | Implemented (search) |
| Rate limiting  | Workers rate-limit binding hook → 429                                                                                     | Implemented; binding needs the account                 |
| Authentication | Cloudflare Access → `Authenticator` → `Principal`                                                                         | Designed; interface implemented                        |
| Authorization  | `requirePermission(perm)` → 401/403; permissions catalogue                                                                | Implemented and tested; not mounted (API is read-only) |
| Caching        | per-route `Cache-Control`; edge cache for anonymous GETs                                                                  | Implemented                                            |
| CORS           | allow-list per environment                                                                                                | Implemented and tested                                 |

## Endpoints

| Area      | Paths                                                                                                  |
| --------- | ------------------------------------------------------------------------------------------------------ |
| System    | `/v1/health`, `/v1/sources`, `/v1/datasets` (freshness), `/v1/openapi.json`                            |
| Quran     | `/v1/quran/editions`, `/surahs`, `/surahs/{n}`, `/verses/{key}`, `/pages/{n}`, `/juz/{n}`, `/hizb/{n}` |
| Audio     | `/v1/reciters`, `/v1/reciters/{id}`, `/v1/riwayat`                                                     |
| Search    | `/v1/search`, `/v1/search/suggest`                                                                     |
| Knowledge | `/v1/knowledge/entity`, `/relations`, `/paths`                                                         |

## External integrations

- Providers are reached only through adapters (`packages/sources`) at import time; the running site depends on no provider except audio streaming.
- If a provider is unavailable the application keeps working from stored data; imports fail closed.
- Attribution, licence metadata and freshness: `/v1/sources`, `/v1/datasets`, manifests and the Sources page.

## Planned

Authenticated `/v1/admin/*` (editorial queues, assignments, decisions, imports) behind Access + RBAC + audit; `/v1/me/*` for accounts; public API keys and quotas when third parties are approved.
