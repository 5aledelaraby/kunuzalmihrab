// Safari's engine: a surah playing. Which rule makes the page wait? Rules are taken out one group at a time.
import { webkit, chromium, devices } from "playwright";
import { versions } from "./lib.mjs";
const WK = process.env.ENGINE === "webkit", V = Object.fromEntries(versions());
const g = {
  wrap: "text-wrap", place: "::placeholder", links: "text-underline-offset: 0\\.35em|text-decoration-color: color-mix", shadow: "main \\.card|main \\.btn-primary|main :is\\(a, ?button\\)\\.card", type: "main, ?\\.site-footer|dir=.?rtl.?\\] main|main \\.lead|main h2:where|surah-head h1|\\.adhkar", crumbs: "breadcrumbs", bar: "side-bar", input: "main \\.input|main input\\[|accent-color", settle: "animation-timeline: view|view\\(\\)", head: "scroll\\(root\\)|head-lift", sheet: "sheet-up|shade-in",
};
const variants = [["a"], ["b"], ...Object.entries(g).map(([k, r]) => ["b", k, r]), ["b", "all", Object.values(g).join("|")]];
const b = WK ? await webkit.launch() : await chromium.launch({ args: ["--ignore-certificate-errors"] });
const wav = (() => { const n = 8000 * 30, h = Buffer.alloc(44 + n, 128); h.write("RIFF", 0); h.writeUInt32LE(36 + n, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(8000, 24); h.writeUInt32LE(8000, 28); h.writeUInt16LE(1, 32); h.writeUInt16LE(8, 34); h.write("data", 36); h.writeUInt32LE(n, 40); return h; })();
for (let round = 0; round < 3; round++) for (const [v, name = "", rx] of variants) {
  const c = await b.newContext({ ...devices["iPhone 15 Pro"], ignoreHTTPSErrors: true, serviceWorkers: "block", locale: "ar" }), p = await c.newPage();
  await p.route(/\.mp3|audio/, (r) => r.request().resourceType() === "document" ? r.continue() : r.fulfill({ body: wav, contentType: "audio/wav", headers: { "accept-ranges": "bytes" } }));
  await p.goto(V[v] + "/ar/quran/1", { waitUntil: "load" });
  const gone = rx ? await p.evaluate((rx) => { const R = new RegExp(rx); let n = 0; const walk = (o) => { for (let i = o.cssRules.length - 1; i >= 0; i--) { const r = o.cssRules[i]; if (r.cssRules?.length && !r.selectorText) walk(r); else if (R.test(r.cssText)) { o.deleteRule(i); n++; } } }; for (const s of document.styleSheets) try { walk(s); } catch {} return n; }, rx) : 0;
  await p.waitForTimeout(500);
  const frames = () => p.evaluate(() => new Promise((ok) => { const d = []; let l = performance.now(); const s = l; const f = () => { const n = performance.now(); d.push(n - l); l = n; if (n - s > 2500) { d.sort((a, b) => a - b); ok(`${d.length}f p50 ${Math.round(d[d.length >> 1])} p95 ${Math.round(d[Math.floor(d.length * 0.95)])} max ${Math.round(d.at(-1))}`); } else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  const idle = await frames(), t = Date.now();
  await p.locator("[data-play-surah]").first().click({ timeout: 15000 }).catch((e) => console.log("click", String(e).slice(0, 80)));
  await p.waitForSelector('.player[data-status="playing"]', { timeout: 15000 }).catch(() => console.log("not playing"));
  const start = Date.now() - t, playing = await frames(), t2 = Date.now();
  await p.locator('a[href="/ar/quran"]:visible').first().click({ timeout: 15000 }).catch(() => {});
  await p.waitForURL(/\/ar\/quran$/, { timeout: 15000 }).catch(() => {});
  console.log(round, (v + " -" + name).padEnd(10), "gone", gone, "| idle", idle, "| play start", start, "|", playing, "| leave", Date.now() - t2);
  await c.close();
}
await b.close();
