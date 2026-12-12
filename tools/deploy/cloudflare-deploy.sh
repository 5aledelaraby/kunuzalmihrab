#!/usr/bin/env bash
# Deploy command for Cloudflare Workers Builds (see cloudflare-build.sh): the database (migrate,
# seed only when empty), the Worker, a check of the live site, and IndexNow.
set -euo pipefail
cd "$(dirname "$0")/../../apps/api"
SITE=https://kunuzalmihrab.com
DB_NAME=kunuz-al-mihrab-production
CONFIG=wrangler.production.jsonc
fail() { echo "DEPLOY FAILED: $1"; exit 1; }

find_id() { pnpm exec wrangler d1 list --json | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const x=JSON.parse(s).find(d=>d.name===process.argv[1]);console.log(x?x.uuid:"")})' "$DB_NAME"; }
id=$(find_id) || fail "could not list the D1 databases (the build token needs D1 Edit)"
test -n "$id" || fail "database $DB_NAME not found"
sed -i "s/00000000-0000-0000-0000-00000000beef/$id/" "$CONFIG"
pnpm exec wrangler d1 migrations apply DB --remote --config "$CONFIG"
pnpm exec wrangler deploy --config "$CONFIG"

for i in $(seq 1 20); do
  code=$(curl -s -o /tmp/ar.html -w '%{http_code}' "$SITE/ar" || true)
  [ "$code" = 200 ] && grep -q "كنوز المحراب" /tmp/ar.html && break
  sleep 6
done
[ "$code" = 200 ] || fail "$SITE/ar answered HTTP $code"
curl -fsS "$SITE/ar/quran/1" | grep -q "ٱلْحَمْدُ" || fail "surah page has no Quran text"
curl -fsS "$SITE/v1/health" | grep -q '"ok"' || fail "API health check failed"
echo "live site checks passed"
node ../website/scripts/indexnow.mjs || echo "IndexNow did not accept the update; it is retried on the next deploy"
