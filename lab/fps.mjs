// Safari's engine: how long do frames take on a page while it scrolls and plays, before, after, and after with one addition switched off at a time?
import { webkit, chromium, devices } from "playwright";
import { versions } from "./lib.mjs";
const WK = process.env.ENGINE === "webkit";
const V = Object.fromEntries(versions());
const off = {
  "a": ["a", ""], "b": ["b", ""],
  "b -header": ["b", ".site-header{animation:none!important}"],
  "b -settle": ["b", "main *{animation-timeline:auto!important}main :is(.daily,.home-topics,.now>li,.pillars>li,.hb-col,.guide-list>li,.en-section){animation:none!important}"],
  "b -shadows": ["b", "main .card,main .btn-primary{box-shadow:none!important}"],
  "b -wrap": ["b", "main *{text-wrap:wrap!important}"],
  "b -cv": ["b", ".hl-item{content-visibility:visible!important}"],
};
const b = WK ? await webkit.launch() : await chromium.launch({ args: ["--ignore-certificate-errors"] });
for (let round = 0; round < 2; round++) for (const path of ["/ar/quran/2", "/ar", "/ar/quran/1"]) for (const [name, [v, css]] of Object.entries(off)) {
  const c = await b.newContext({ ...devices["iPhone 15 Pro"], ignoreHTTPSErrors: true, serviceWorkers: "block", locale: "ar" }), p = await c.newPage();
  await p.addInitScript((css) => { localStorage.setItem("kunuz:v2:install", JSON.stringify({ closed: Date.now() })); localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true })); if (css) document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = css; document.head.append(s); }); }, css);
  const t0 = Date.now();
  await p.goto(V[v] + path, { waitUntil: "load" }); const load = Date.now() - t0;
  await p.waitForTimeout(1000);
  const run = (scroll) => p.evaluate((scroll) => new Promise((ok) => { const d = []; let l = performance.now(), s = l, y = 0; const f = (t) => { const n = performance.now(); d.push(n - l); l = n; if (scroll) scrollTo(0, (y += 25)); if (n - s > 1800) { d.sort((a, b) => a - b); ok(`${d.length}f p50 ${Math.round(d[d.length >> 1])} max ${Math.round(d.at(-1))}`); } else requestAnimationFrame(f); }; requestAnimationFrame(f); }), scroll);
  const idle = await run(false), sc = await run(true);
  await p.evaluate(() => scrollTo(0, 0));
  const t1 = Date.now(); await p.locator("[data-open-site-settings]").first().click({ timeout: 15000 }).catch(() => {}); const click = Date.now() - t1;
  console.log(round, path, name.padEnd(12), "load", load, "| idle", idle, "| scroll", sc, "| click", click);
  await c.close();
}
await b.close();
