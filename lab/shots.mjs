// screenshots and text of a few pages: node lab/shots.mjs <dist> <out> <pages-file>
import { createServer } from "node:http";
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, extname, resolve } from "node:path";
const [dist, out, list] = process.argv.slice(2);
const req = createRequire(resolve("site/apps/website/package.json"));
const { chromium } = req("@playwright/test");
const T = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png" };
const srv = createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
  const f = [join(dist, p), join(dist, p + ".html"), join(dist, p, "index.html")].find((x) => existsSync(x) && extname(x));
  if (!f) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": T[extname(f)] ?? "application/octet-stream" }); r.end(readFileSync(f));
}).listen(8123);
mkdirSync(join(out, "shots"), { recursive: true });
const b = await chromium.launch();
for (const line of readFileSync(list, "utf8").split("\n").filter(Boolean)) {
  const [path, sel] = line.split(" ");
  const pg = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await pg.goto("http://localhost:8123" + path, { waitUntil: "load" }).catch(() => {});
  await pg.waitForTimeout(1500);
  const n = path.replace(/\W+/g, "_").slice(1);
  if (sel) await pg.locator(sel).first().screenshot({ path: join(out, "shots", n + ".png") }).catch((e) => console.log(path, String(e).slice(0, 200)));
  else await pg.screenshot({ path: join(out, "shots", n + ".png"), fullPage: true }).catch((e) => console.log(e));
  writeFileSync(join(out, "shots", n + ".txt"), (await pg.locator(sel || "main").first().innerText().catch(() => "")).slice(0, 9000));
  await pg.close();
}
await b.close(); srv.close();
