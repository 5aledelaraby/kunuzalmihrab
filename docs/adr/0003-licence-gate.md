# ADR-0003: Licence gate enforced in code

**Status:** accepted · 2026-12-09, changed the same day: the owner had the gate switched off in production. How it runs now: [licence-gate.md](../licence-gate.md). The text below is the original decision.

**Context.** The brief forbids bypassing licensing and publishing unverified material, yet the product must be built and reviewed before every licence is confirmed.

**Decision.** Every source has `license_status` (verified / pending / restricted / unknown). `isDisplayable()` decides visibility. Development and staging may show `pending` content with a visible banner; production shows only `verified` — the API forces `allowUnverified = false` when `ENVIRONMENT=production` regardless of configuration, and returns `451` for gated content. The website build mirrors the rule (notice instead of text; gated pages excluded from sitemaps).

**Consequences.** Production launch is blocked until licences are verified or sources replaced. Surah metadata (names, counts) is served as factual structure — proposed, awaiting owner approval (source-policy.md).
