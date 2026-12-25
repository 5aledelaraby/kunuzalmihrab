set -uo pipefail
cd apps/api; pnpm exec wrangler dev --config wrangler.lab.json --port 4321 > /tmp/out/real-worker.log 2>&1 &
cd ../website; for i in $(seq 60); do curl -fs localhost:4321/ar/prayer -o /dev/null && break; sleep 1; done
curl -s localhost:4321/push/key; echo; google-chrome --version
for u in https://fcm.googleapis.com/fcm/send/x https://web.push.apple.com/x https://updates.push.services.mozilla.com/wpush/v2/x; do
  curl -s -o /dev/null -X POST -H 'ttl: 60' -w "$u %{http_code} first %{time_total}s\n" $u; curl -s -o /dev/null -o /dev/null -X POST -H 'ttl: 60' -w "again %{http_code} connect %{time_appconnect} total %{time_total}\n" $u $u | tail -1; done | tee /tmp/out/services.txt
sudo apt-get install -y -q imagemagick xdotool fonts-noto-core > /dev/null 2>&1
xvfb-run -a -s "-screen 0 1280x900x24" node real.mjs 2>&1 | tee /tmp/out/real.txt

grep -aE "error|refused|warn" /tmp/out/real-worker.log | head -20
