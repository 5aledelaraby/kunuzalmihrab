// Pictures of each page: phone (light, dark) and laptop (light), top of the page and the whole page; axe.
import { chromium, webkit } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { pages, part, versions } from "./lib.mjs";
const out = process.argv[2], WK = process.env.ENGINE === "webkit";
const browser = WK ? await webkit.launch() : await chromium.launch({ args: ["--ignore-certificate-errors"] });
const jobs = [];
for (const p of part(pages("shots"))) for (const [v, base] of versions()) for (const [name, w, h, theme, phone] of WK ? [["phone", 402, 780, null, 1], ["phone-dark", 402, 780, "dark", 1]] : [["laptop", 1366, 768, null, 0], ["laptop-dark", 1366, 768, "dark", 0]]) jobs.push({ p, v, base, name, w, h, theme, phone });
const report = {};
let i = 0;
async function worker() {
  while (i < jobs.length) {
    const j = jobs[i++], id = `${j.v}-${j.name}-${j.p.replace(/[^a-z0-9]+/gi, "_").slice(1)}`;
    const ctx = await browser.newContext({ viewport: { width: j.w, height: j.h }, deviceScaleFactor: j.phone ? 1.5 : 1, isMobile: !!j.phone, hasTouch: !!j.phone, ignoreHTTPSErrors: true, serviceWorkers: "block", locale: j.p.slice(1, 3) });
    const page = await ctx.newPage(), errs = [];
    page.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
    await page.addInitScript((t) => { if (t) localStorage.setItem("kunuz:v1:theme2", JSON.stringify(t)); localStorage.setItem("kunuz:v2:install", JSON.stringify({ closed: Date.now() })); localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true })); }, j.theme);
    try {
      await page.goto(j.base + j.p, { waitUntil: "load", timeout: 45000 });
      await page.waitForTimeout(1200);
      mkdirSync(`${out}/${j.v}/${j.name}`, { recursive: true });
      const f = j.p.replace(/[^a-z0-9]+/gi, "_").slice(1);
      await page.screenshot({ path: `${out}/${j.v}/${j.name}/${f}.jpg`, type: "jpeg", quality: 70 });
      const H = await page.evaluate(() => document.documentElement.scrollHeight);
      // Walk down so that what waits for the screen is drawn, then one tall picture.
      for (let y = 0; y < Math.min(H, 6000); y += 600) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(60); }
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${out}/${j.v}/${j.name}/${f}-long.jpg`, type: "jpeg", quality: 60, fullPage: true, clip: { x: 0, y: 0, width: j.w, height: Math.min(H, 3600) } });
      const r = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, h: document.documentElement.scrollHeight, fonts: [...document.fonts].filter((f) => f.status === "loaded").map((f) => `${f.family} ${f.weight}`) }));
      const a = await new AxeBuilder({ page }).analyze();
      r.axe = a.violations.map((x) => ({ id: x.id, impact: x.impact, n: x.nodes.length, ex: x.nodes.slice(0, 3).map((y) => `${y.target.join(" ")} :: ${(y.any[0]?.message ?? "").slice(0, 140)}`) }));
      report[id] = { errs, ...r };
    } catch (e) { report[id] = { errs, fail: String(e).slice(0, 300) }; }
    console.log(id, JSON.stringify(report[id]).slice(0, 300));
    await ctx.close();
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
await browser.close();
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
