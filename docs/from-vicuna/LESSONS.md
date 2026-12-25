# Lessons from vicuna-eg.com for kunuzalmihrab.com

> **How the store works, not how this site works.** Written before this site was built. The three branches (`pending`, `staging`, `main`) and the three words in section 1 belong to the store: here there is one branch, `main`, and a merge to it publishes ([AGENTS.md](../../AGENTS.md)). Arabic is under `/ar`, not at the root. The checklist in section 10 is history.

This file is for the AI agent or developer working on **كنوز المحراب** (kunuzalmihrab.com).
Everything here was built, broken and fixed on the owner's store, vicuna-eg.com (Astro + Cloudflare Workers + D1).
Files under `reference/` are copies from that repo. They are **examples to adapt**, not drop-in code:
they still say "Vicuna", belts, prices, `/collections/vicuna-belts/` and so on.

Ask the owner before adopting any rule below as a project rule (he wants no rules invented for him).
Reply to the owner in Egyptian Arabic. Code, comments and commits stay in English.

---

## 1. How the owner works (apply from day one)

- **Three branches, three words.**
  - Work is committed to `pending`.
  - "انشر" means push to `staging`, which deploys the test site.
  - "انشر ع العام" means push to `main`, which deploys the live site.
  - Nothing reaches the live site without that exact phrase.
  - Note: Vicuna deploys with Cloudflare Workers Builds (one Worker per branch). Kunuz deploys from GitHub Actions ("Deploy production"). Keep the same three-step idea in whichever tool deploys.
- **One command before every commit:** `pnpm run check`. It runs the secret scan, architecture boundaries, tests, typecheck, lint and a production build with post-build checks. Never skip it, and never disable a CI check to get green.
- **Secrets never touch git or the chat.** They live only as Cloudflare secrets or GitHub secrets. Never ask the owner for a token or password, and never print one. `reference/tools/architecture/check-secrets.mjs` scans the repo in CI.
- **The owner's personal data never goes to a public repo.** That covers photos, documents, phone and address.
- **Write decisions down.**
  - `AGENTS.md` holds the rules for any agent.
  - `architecture/adr/NNNN-*.md` records each structural decision: context, decision, consequences.
  - A future agent reads these before changing anything.
- **Database migrations go into both databases (staging and production) before the code that needs them reaches `main`.** The API has a `schemaReady` check, so it refuses cleanly instead of crashing when a column is missing.
- **After every publish, verify the live site, not the build:**
  - `curl` the changed pages;
  - run `python3 reference/tools/verify/crawl.py https://kunuzalmihrab.com`, which checks every page in the sitemap and every photo, font and film they link to;
  - then run IndexNow.

## 2. Repo shape

`reference/package.json`, `turbo.json`, `pnpm-workspace.yaml`, `tools/architecture/`, `architecture/`:

- **The layout:** a modular monolith in one pnpm workspace. `apps/*` holds deployables (website, api). `packages/*` holds pure TypeScript with no UI (seo, content, and so on).
- **Boundaries are enforced in CI** by `check-boundaries.mjs` and `boundaries.json`:
  - packages never import apps;
  - packages import each other only by name.
    For Kunuz, natural packages are `quran`, `hadith`, `seo`, `content`, each with its own tests.
- **New units are created** with `node tools/architecture/new-unit.mjs <package|app> <name>`, never by copying folders.
- **Tests** use `node:test` only, with no test framework to install. Table-test every helper (SEO, slugs, text normalisation).
- **Turborepo** caches typecheck and build. Anything outside a package that the build reads (a `content/` folder, say) goes into `globalDependencies`.

## 3. Staging must never compete with the live site in Google

`reference/apps/website/src/deploy-env.ts`, `packages/seo/src/meta.ts`, `wrangler.toml`:

- **`DEPLOY_ENV` is required** (`production`, `staging` or `preview`) and has **no default**. A missing value fails the build. Only `production` is indexable.
- **Staging is blocked three ways:**
  - `<meta name="robots" content="noindex,nofollow">`;
  - an `X-Robots-Tag: noindex, nofollow` header (`public/_headers`, staging build only);
  - `robots.txt` with `Disallow: /`.
- **In `wrangler.toml`, set `workers_dev = false` and `preview_urls = false`.** Otherwise `*.workers.dev` and preview links become extra, indexable copies of the site.

## 4. SEO foundations that worked

- **Rendered HTML:** every page is pre-rendered (Astro SSG). Titles, canonicals, hreflang, structured data and text are in the HTML, never injected by client JavaScript.
- **JSON-LD:** structured data comes from one package (`reference/packages/seo/src/jsonld.ts`) and is serialised with `serializeJsonLd()`, which is XSS-safe. For Kunuz the useful types are `WebSite` (add `SearchAction` only once Kunuz has a real search page; Vicuna has none, so it leaves it out), `Organization`, `BreadcrumbList`, `Article`, `FAQPage` where honest, and `AudioObject` for recitations.
- **Post-build checks** (`reference/apps/website/scripts/check-dist.mjs`) run on the built `dist/` and fail the build on any violation. Adapt these checks:
  - **No orphan pages:** every indexable page is linked from another page.
  - **hreflang both ways:** if page A names B as its other language, B must name A.
  - **Unlisted pages:** a fixed list of pages stays `noindex` and out of the sitemap even in production (thank-you, search results, forms).
  - **No foreign script:** no Arabic text on English pages outside an element marked `lang="ar"`, and the reverse rule for Kunuz.
  - **Budgets:** a JavaScript budget, and checks that the canonical and sitemap match.
- **Sitemap:** one `<url>` per line, with its images (`reference/apps/website/src/pages/sitemap.xml.ts`).
- **Files for crawlers:**
  - `/llms.txt` (`lib/llms.ts`), a short Markdown map of the site for AI assistants;
  - RSS feeds for new articles (`lib/rss.ts`);
  - `site.webmanifest` and a favicon set;
  - an IndexNow key file in `public/`, then `node scripts/indexnow.mjs` after each publish so Bing and Yandex pick up changes within hours.
- **Google Search Console:** verify the domain, submit the sitemap, and use URL Inspection, then Request Indexing for the home page.
- **Ids and slugs (ADR 0004):** ids are permanent. A slug may change only together with a 301 redirect. For Kunuz this matters for surah, ayah, hadith and fatwa addresses: choose the URL scheme once and keep it forever.
- **No cloaking:** never show Google text that visitors cannot see.

## 5. Performance (Vicuna holds PageSpeed 100)

- **CSS:** stylesheet inlined into every page (`inlineStylesheets: "always"` in `astro.config.mjs`), so there is no render-blocking CSS request.
- **Fonts:** self-hosted woff2 files, preloaded in the page head, with `font-display: swap` (`reference/apps/website/src/styles/fonts.css`). Arabic fonts are heavy, so subset them.
- **Asset fingerprinting:** after the build, `scripts/fingerprint.mjs` (with `src/lib/fingerprint.ts`) rewrites `/img/`, `/fonts/` and similar links to `/v/<hash>/<path>`. Those files are cached for a year as immutable (`public/_headers`). Plain addresses keep a short cache.
  - **Pitfall we hit:** a 404 on a `/v/` address got cached for a year on phones, and photos stayed broken after the file was fixed.
  - **Fix:** a generation salt (`ADDRESS_GENERATION`) gives every file a fresh address, and `check-dist` now fails on any missing versioned file.
  - **Gotcha:** `/v/*` bypasses the Worker (`run_worker_first` excludes it), so headers the Worker sets do not apply there.
- **Animation:** animate only `opacity` and `transform`. Never measure layout during page load.
- **Media:** load photos and audio lazily, play only what is on screen, and give images explicit sizes.

## 6. The site Worker (`reference/apps/website/src/worker.ts`)

A small Worker runs before the static files. It handles:

- **Redirects:** 301s to the trailing-slash form, plus old and short addresses (`shortcutRedirect`, `englishRootRedirect`).
- **Compressed responses:** pages are sent compressed and marked `no-transform` (`untransformed()`), so Cloudflare does not rewrite them.
- **No caching of missing files:** `noStoreIfMissing` sends `no-store` for 404s.

Keep the photo, font and script folders out of `run_worker_first`, so they are served straight from the assets.

## 7. Arabic and right-to-left lessons

- **Two languages:** one language at the root and the other under a prefix (Vicuna: English at `/`, Arabic at `/ar/`; see ADR 0017). For Kunuz, Arabic at the root and English under `/en/` is the natural choice.
  - Set `dir="rtl"` and `lang` on `<html>`;
  - link every page to its translation with hreflang both ways, plus `x-default`;
  - put a language switch in the menu and footer.
- **RTL overflow pitfall:** an off-screen element with `left:-9999px`, such as a honeypot field, pushes an RTL page sideways on phones. Hide it with a clip class instead (`.hp`: `position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0)`).
- **Arabic search:** normalise text before matching. Strip tashkeel; unify أ/إ/آ to ا, ة to ه and ى to ي. Keep the original text for display.

## 8. Security and operations (`reference/apps/api/`)

- **Admin:** the admin lives on its **own hostname** behind Cloudflare Access (`access.ts`), never on the public site's hostname.
- **Rate limits:** Workers Rate Limiting is applied per visitor on every public write (forms, comments, questions). See `[[ratelimits]]` in `apps/api/wrangler.toml`.
- **Backups and health checks** (`scheduled.ts`):
  - a daily JSON backup of the database goes to a private R2 bucket and to the owner's Telegram;
  - an hourly health check of the site alerts on Telegram at most once a day.
- **Telegram notices** (`notify.ts`, `lib/activity.ts`, `scripts/activity.ts`):
  - the owner gets short messages for important events;
  - messages from staging are tagged as tests;
  - robots and visitors who refused cookies send nothing.
- **Privacy page:** it must describe what the site really does with data. Adding analytics or any third-party service means updating the privacy page in the same change.

## 9. Content honesty

These carry over directly to a religious site:

- **No invented content:** no invented reviews, ratings, visitor counts or testimonials. No third-party photos or texts without rights.
- **Wording:** if the owner gives a wording rule, record it in `AGENTS.md` and add a test that fails when the forbidden wording appears (Vicuna's `test/articles.test.ts` is the pattern).
- **Scholarly review:** for Kunuz, the owner's approval as project owner is **not** a scholarly approval of religious content. Keep source attribution visible: the mushaf edition, the translator, the reciter, the hadith collection and grading, the scholar behind each fatwa.

## 10. Checklist for the first weeks of Kunuz

1. `AGENTS.md` written: what the repo is, commands, publish words, security rules, definition of done.
2. `pnpm run check` exists and runs in CI on `main` and `staging`.
3. Staging and production split, with staging noindexed three ways and no workers.dev or preview addresses.
4. A permanent URL scheme decided and written in an ADR.
5. `@platform/seo` adapted: canonical, robots, sitemap, JSON-LD.
6. `check-dist.mjs` adapted: orphans, hreflang, noindex list, JS budget.
7. Fingerprinting with the generation salt, a one-year cache on `/v/`, and a missing-file check.
8. `llms.txt`, RSS, webmanifest, IndexNow key and script.
9. Search Console verified, sitemap submitted, home page Request Indexing done.
10. Daily backup to R2, hourly health check, Telegram alerts.
11. `crawl.py` run after every publish.
