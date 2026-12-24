// Interaction latency on a slowed CPU: real taps, Event Timing API durations (what INP is made of), long tasks while loading, bytes in the first 15 s.
import { chromium, devices } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
const [out, base] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--ignore-certificate-errors"] });
const res = {};
const NAV = process.argv[4] === "nav";
const scenarios = NAV ? {
  "home > surah 18": { path: "/ar", steps: [['a[href="/ar/quran/18"]', "nav"]] },
  "home > surah 2": { path: "/ar", steps: [['a[href="/ar/quran/2"]', "nav"]] },
  "home > surah 2, tap at once": { path: "/ar", steps: [['a[href="/ar/quran/2"]', "nav0"], [".tab-more > summary", 0]] },
  "home > reciters": { path: "/ar", steps: [['a[href="/ar/reciters"]', "nav"]] },
  "home > mushaf": { path: "/ar", steps: [['a[href="/ar/quran/page/1"]', "nav"]] },
  "surah 2 > home": { path: "/ar/quran/2", steps: [['.tabbar a[href="/ar"], nav a[href="/ar"]', "nav"]] },
  "surah 36 > next": { path: "/ar/quran/36", steps: [['a[href="/ar/quran/37"]', "nav"]] },
  "mushaf > next page": { path: "/ar/quran/page/50", steps: [['a[href="/ar/quran/page/51"]', "nav"]] },
  "playing, then settings": { path: "/ar/quran/36", steps: [["[data-play-ayah]", 4000], ["[data-open-site-settings]", 0]] },
  "playing, then ayah menu": { path: "/ar/quran/2", steps: [["[data-play-ayah]", 4000], [".ab-more > summary", 0]] },
  "first tap while loading": { path: "/ar/quran/2", early: true, steps: [["[data-play-ayah]", 0]] },
} : {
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
      const nav = [];
      for (const [sel, then] of sc.steps ?? []) {
        const link = page.locator(sel).first();
        await link.scrollIntoViewIfNeeded({ timeout: 20000 });
        const old = await page.evaluate(() => { window.__swap = 0; document.addEventListener("astro:after-swap", () => { const t = performance.now(); requestAnimationFrame(() => setTimeout(() => (window.__swap = [Math.round(t), Math.round(performance.now())]))); }, { once: true }); document.addEventListener("click", () => (window.__clk = performance.now()), { once: true, capture: true }); return location.href; });
        await link.tap({ timeout: 20000 });
        if (String(then).startsWith("nav")) {
          await page.waitForFunction(() => window.__swap, null, { timeout: 30000 }).catch(() => {});
          nav.push(await page.evaluate(() => [window.__swap?.[0] - window.__clk, window.__swap?.[1] - window.__clk].map(Math.round)));
          if (then === "nav") await page.waitForTimeout(1500);
        } else await page.waitForTimeout(then);
      }
      if (sc.steps) {
        await page.waitForTimeout(1500);
        const ev = await page.evaluate(() => window.__ev), lt = await page.evaluate(() => window.__lt);
        runs.push({ worst: ev.sort((a, b) => b[1] - a[1]).slice(0, 3), nav, ltMax: Math.max(0, ...lt.map((x) => x[1])), lts: lt.sort((a, b) => b[1] - a[1]).slice(0, 4) });
        await ctx.close();
        continue;
      }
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
