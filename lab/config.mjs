// A local copy of the site Worker: the same code and routes, without what needs Cloudflare's own servers.
import { readFileSync, writeFileSync } from "node:fs";
let s = readFileSync("apps/api/wrangler.production.jsonc", "utf8").replace(/^\s*\/\/.*$/gm, "");
const c = new Function(`return (${s})`)();
delete c.ai; delete c.routes; delete c.ratelimits;
writeFileSync("apps/api/wrangler.lab.json", JSON.stringify(c));
