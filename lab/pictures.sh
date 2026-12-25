set -uo pipefail
cd apps/api; pnpm exec wrangler dev --config wrangler.lab.json --port 4321 > /dev/null 2>&1 &
cd ../website; pnpm exec playwright install --with-deps webkit chromium > /dev/null; sudo apt-get install -y -q fonts-noto-core > /dev/null 2>&1
for i in $(seq 60); do curl -fs localhost:4321/ar/prayer -o /dev/null && break; sleep 1; done
node pictures.mjs 2>&1 | tee /tmp/out/pictures.txt
