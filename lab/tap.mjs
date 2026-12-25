// The player and the panels on a slowed phone: does the sound go on while pages change, and how long does a press take?
import { chromium, devices } from "playwright";
import { writeFileSync } from "node:fs";
import { versions } from "./lib.mjs";
const out = process.argv[2];
const b = await chromium.launch({ args: ["--ignore-certificate-errors", "--autoplay-policy=no-user-gesture-required"] });
const res = {};
const S = { "home: settings": ["/ar", "[data-open-site-settings]"], "home: more": ["/ar", ".tab-more > summary"], "home: theme": ["/ar", "[data-cycle-theme]"], "surah 2: ayah menu": ["/ar/quran/2", ".ab-more > summary"], "surah 2: settings": ["/ar/quran/2", "[data-open-site-settings]"], "hadith: language": ["/ar/hadith/abudawud/1", ".lang-pick > summary"] };
for (let i = 0; i < 3; i++) for (const [name, [path, sel]] of Object.entries(S)) for (const [v, base] of versions()) {
  const ctx = await b.newContext({ ...devices["Pixel 7"], ignoreHTTPSErrors: true, serviceWorkers: "block" });
  const p = await ctx.newPage(); const cdp = await ctx.newCDPSession(p);
  await p.addInitScript(() => { localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true })); window.__e = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => e.interactionId && window.__e.push(e.duration))).observe({ type: "event", durationThreshold: 16, buffered: true }); });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 5 });
  try { await p.goto(base + path, { waitUntil: "load" }); await p.waitForTimeout(1800); await p.locator(sel).first().tap({ timeout: 15000 }); await p.waitForTimeout(1200); ((res[name] ??= {})[v] ??= []).push(Math.max(0, ...(await p.evaluate(() => window.__e)))); } catch (e) { ((res[name] ??= {})[v] ??= []).push(String(e).slice(0, 80)); }
  await ctx.close();
}
console.log(JSON.stringify(res, null, 1)); writeFileSync(`${out}/tap.json`, JSON.stringify(res));
await b.close();
