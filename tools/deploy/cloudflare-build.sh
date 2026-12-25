#!/usr/bin/env bash
# Build command for Cloudflare Workers Builds (Settings > Builds of the kunuz-al-mihrab Worker,
# root directory apps/api). It runs by itself for every commit of main. The full checks (pnpm check,
# browser tests) run on GitHub for each pull request, and this build doesn't wait for them.
set -euo pipefail
cd "$(dirname "$0")/../.."
fail() { echo "BUILD CHECK FAILED: $1"; exit 1; }
export MIHRAB_ENV=production MIHRAB_PUBLISH_PENDING=true
export SITE_URL=https://kunuzalmihrab.com PUBLIC_API_URL=https://kunuzalmihrab.com
command -v pnpm >/dev/null || npm install -g pnpm@10.28.0
pnpm install --frozen-lockfile
# The licensed Quran and reciter data lives in the owner's private repository (owner decision
# 2026-12-24). Workers Builds needs the build secret DATA_TOKEN (read-only token for that
# repository), set in the Worker's Settings > Builds > Variables and secrets.
test -n "${DATA_TOKEN:-}" || fail "the build secret DATA_TOKEN is missing in Cloudflare (Settings > Builds > Variables and secrets), so the licensed data files cannot be fetched"
bash scripts/fetch-private-data.sh
# Every merge to main goes live through this script, without waiting for the checks on GitHub. So the
# data gates run here too: changed Quran text stops the deploy, and the site stays as it is.
pnpm data:verify || fail "the data gates found a problem (see the lines above)"
pnpm db:seed:generate
pnpm --filter @mihrab/website build

cd apps/website/dist
test -f ar.html && test -f en.html && test -f 404.html || fail "main pages missing"
grep -q "كنوز المحراب" ar.html || fail "Arabic brand name missing"
grep -q 'rel="canonical" href="https://kunuzalmihrab.com/ar"' ar.html || fail "canonical URL is not the production domain"
grep -q 'content="index, follow"' ar.html || fail "production pages must be indexable"
grep -q "ٱلْحَمْدُ" ar/quran/1.html || fail "Quran text missing from the surah pages"
grep -q "connect-src 'self' https://kunuzalmihrab.com" _headers || fail "CSP does not allow the production API"
echo "build checks passed"
