# ADR-0001: Monorepo and technology stack

**Status:** accepted · 2026-12-09

**Context.** The brief asks for a long-lived, modular platform on Cloudflare with strict TypeScript, schemas, tests and CI, starting from an empty repository.

**Decision.** pnpm workspaces + Turborepo; TypeScript strict (`noUncheckedIndexedAccess`); Astro (website) with React islands; Hono on Cloudflare Workers (API); D1 behind a repository interface; Zod for validation; Vitest and Playwright; ESLint (typescript-eslint) and Prettier. Internal packages are consumed as TypeScript source (no per-package build step).

**Consequences.** One install, one lockfile, shared domain logic; fast builds. Packages must stay platform-neutral in their main entry; Node-only code lives in `./node` sub-entries.
