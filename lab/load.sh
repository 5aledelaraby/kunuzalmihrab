set -uo pipefail
# For this measurement only: a stand-in push service on this machine that answers after LAG ms.
sed -i 's#^const SERVICES = \[#const SERVICES = [ /^127\\.0\\.0\\.1$/,#; s#u.protocol === "https:" \&\& !u.port \&\& ##' apps/api/src/push-hub.ts
grep -n "127" apps/api/src/push-hub.ts; grep -n "SERVICES.some" apps/api/src/push-hub.ts
cat > /tmp/mock.mjs <<'X'
import { createServer } from "node:http";
import { appendFileSync } from "node:fs";
const LAG = Number(process.env.LAG ?? 150); let on = 0, most = 0;
createServer((q, r) => { on++; most = Math.max(most, on); q.resume(); q.on("end", () => setTimeout(() => { on--; appendFileSync("/tmp/hits.txt", `${Date.now()} ${q.headers.topic} ${most}\n`); r.writeHead(201).end(); }, q.headers.topic === "hello" ? 0 : LAG)); }).listen(9100);
X
node /tmp/mock.mjs &
cd apps/api; pnpm exec wrangler dev --config wrangler.lab.json --port 4321 > /tmp/out/load-worker.log 2>&1 &
for i in $(seq 60); do curl -fs localhost:4321/push/key -o /dev/null && break; sleep 1; done
node ../website/load.mjs 2>&1 | tee /tmp/out/load.txt
tail -5 /tmp/out/load-worker.log
