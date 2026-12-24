// Interaction latency on a slowed CPU: real taps, Event Timing API durations (what INP is made of), long tasks while loading, bytes in the first 15 s.
import { chromium, devices } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
const [out, base] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--ignore-certificate-errors"] });
const res = {};
const scenarios = {
  "home: early tap (more sheet)": { path: "/ar", early: true, tap: [".tab-more > summary"] },
  "home: more sheet": { path: "/ar", tap: [".tab-more > summary"] },
  "home: settings": { path: "/ar", tap: ["[data-open-site-settings]"] },
  "home: play": { path: "/ar", tap: ["[data-hero-play]"] },
  "home: theme": { path: "/ar", tap: ["[data-cycle-theme]"] },
  "home: open surah list": { path: "/ar", tap: ['.cta a[href="/ar/quran"]'] },
  "surah 2: ayah menu": { path: "/ar/quran/2", tap: [".ab-more > summary"] },
  "surah 2: play ayah": { path: "/ar/quran/2", tap: ["[data-play-ayah]"] },
  "surah 2: bookmark": { path: "/ar/quran/2", tap: ["[data-bookmark]"] },
  "surah 2: settings": { path: "/ar/quran/2", tap: ["[data-open-site-settings]"] },
  "surah 2: theme": { path: "/ar/quran/2", tap: ["[data-cycle-theme]"] },
  "surah 36: settings": { path: "/ar/quran/36", tap: ["[data-open-site-settings]"] },
  "reciters: type": { path: "/ar/reciters", type: ["#rq", "العفاسي"] },
};
for (const [name, sc] of Object.entries(scenarios)) {
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const ctx = await browser.newContext({ ...devices["Pixel 7"], ignoreHTTPSErrors: true, serviceWorkers: "allow" });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
    await page.addInitScript(() => {
      window.__ev = []; window.__lt = [];
      new PerformanceObserver((l) => l.getEntries().forEach((e) => e.interactionId && window.__ev.push([e.name, Math.round(e.duration), Math.round(e.processingEnd - e.processingStart), Math.round(e.processingStart - e.startTime)]))).observe({ type: "event", durationThreshold: 16, buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: "longtask", buffered: true });
    });
    try {
      await page.goto(base + sc.path, { waitUntil: sc.early ? "domcontentloaded" : "load" });
      if (!sc.early) await page.waitForTimeout(2500);
      const el = page.locator((sc.tap ?? sc.type)[0]).first();
      if (sc.tap) await el.tap({ timeout: 20000 });
      else { await el.click(); await el.pressSequentially(sc.type[1], { delay: 60 }); }
      await page.waitForTimeout(1500);
      const ev = await page.evaluate(() => window.__ev), lt = await page.evaluate(() => window.__lt);
      const worst = ev.sort((a, b) => b[1] - a[1])[0] ?? null;
      runs.push({ worst, lt: lt.length, ltMs: lt.reduce((a, b) => a + b[1], 0), ltMax: Math.max(0, ...lt.map((x) => x[1])) });
    } catch (e) { runs.push({ error: String(e).slice(0, 160) }); }
    await ctx.close();
  }
  res[name] = runs;
  console.log(name, JSON.stringify(runs));
}
await browser.close();
writeFileSync(`${out}/inp.json`, JSON.stringify(res, null, 1));
