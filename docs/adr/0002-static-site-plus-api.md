# ADR-0002: Static website plus API Worker

**Status:** accepted · 2026-12-09

**Context.** Quran text, surah metadata and the reciter directory change only on approved imports. The brief asks for server-rendered, indexable, fast pages and static generation for stable content.

**Decision.** The website is built statically by Astro from the verified datasets (≈2,000 pages in ~6 s) and served from Cloudflare's CDN. Dynamic features call the API Worker (`/v1`). The audio player is a persistent React island (`transition:persist`).

**Consequences.** No database on the reading path; reading works even if the API is down. Search, and later accounts and the admin, depend on the API. When the page count grows by orders of magnitude, long-tail pages can move to on-demand rendering with edge caching (scaling-strategy.md).
