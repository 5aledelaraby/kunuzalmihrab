// Phone screenshots + layout/direction/axe audit for a list of pages.
import { chromium, webkit } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
const [out, base, list] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const jobs = JSON.parse(readFileSync(list, "utf8"));
const WK = process.env.ENGINE === "webkit";
const browser = WK ? await webkit.launch() : await chromium.launch({ args: ["--ignore-certificate-errors"] });
const report = {};
let i = 0;
async function worker() {
  while (i < jobs.length) {
    const j = jobs[i++];
    const id = (j.id ?? `${j.p}${j.theme ? "-" + j.theme : ""}${j.w ? "-w" + j.w : ""}`).replace(/[^a-z0-9]+/gi, "_").replace(/^_/, "");
    const ctx = await browser.newContext({ viewport: { width: j.w ?? 390, height: j.h ?? 844 }, deviceScaleFactor: j.dpr ?? 2, isMobile: !j.desktop, hasTouch: !j.desktop, ignoreHTTPSErrors: true, serviceWorkers: "block", locale: j.p.slice(1, 3), userAgent: j.ua });
    const page = await ctx.newPage();
    const errs = [];
    page.on("pageerror", (e) => errs.push(String(e).slice(0, 200)));
    if (j.theme) await page.addInitScript((t) => localStorage.setItem("kunuz:v1:theme2", JSON.stringify(t)), j.theme);
    if (!j.keepInstall) await page.addInitScript(() => localStorage.setItem("kunuz:v2:install", JSON.stringify({ closed: Date.now() })));
    try {
      await page.goto(base + j.p, { waitUntil: "load", timeout: 45000 });
      await page.waitForTimeout(j.wait ?? 900);
      for (const a of j.do ?? []) { if (a.click) await page.locator(a.click).first().click({ timeout: 5000 }); if (a.key) await page.keyboard.press(a.key); if (a.wait) await page.waitForTimeout(a.wait); if (a.scroll) await page.evaluate((y) => scrollTo(0, y), a.scroll); }
      if (j.shot !== false) await page.screenshot({ path: `${out}/${id}.jpg`, type: "jpeg", quality: 55, fullPage: j.full ?? false, clip: j.full && j.max ? { x: 0, y: 0, width: j.w ?? 390, height: j.max } : undefined });
      const r = await page.evaluate(() => {
        const W = document.documentElement.clientWidth;
        const over = document.documentElement.scrollWidth - W;
        const off = [];
        const pageDir = document.documentElement.dir;
        if (over > 1) for (const e of document.querySelectorAll("body *")) { const b = e.getBoundingClientRect(); if (b.width && (b.right > W + 1 || b.left < -1) && getComputedStyle(e).position !== "fixed") { off.push(`${e.tagName}.${String(e.className?.baseVal ?? e.className).slice(0, 60)} ${Math.round(b.left)}..${Math.round(b.right)}`); if (off.length > 6) break; } }
        // Text whose script direction disagrees with the direction it is laid out in, without an own dir/lang.
        const AR = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/, LT = /[A-Za-z\u00C0-\u024F\u0400-\u04FF]/;
        const mixed = [];
        const lang = document.documentElement.lang;
        const w = document.createTreeWalker(document.querySelector("main") ?? document.body, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) {
          const t = w.currentNode.textContent.trim(), p = w.currentNode.parentElement;
          if (!t || !p || p.closest("script,style,template,svg") ) continue;
          const st = getComputedStyle(p);
          if (st.display === "none" || !p.getClientRects().length) continue;
          const l = p.closest("[lang]")?.lang ?? "";
          const hasAr = AR.test(t), hasLt = LT.test(t);
          if (st.direction === "ltr" && hasAr && !["ar", "ur", "fa"].includes(l)) mixed.push(["arabic-in-ltr", l, t.slice(0, 80)]);
          else if (st.direction === "rtl" && hasLt && !hasAr) mixed.push(["latin-in-rtl", l, t.slice(0, 80)]);
          if (mixed.length > 40) break;
        }
        const small = [...document.querySelectorAll("a,button,summary,input,select")].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.height && (b.height < 24 || b.width < 24) && getComputedStyle(e).display !== "inline"; }).slice(0, 12).map((e) => `${e.tagName}.${String(e.className).slice(0, 40)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
        const zoom = [...document.querySelectorAll('input:not([type=checkbox],[type=radio],[type=range],[type=hidden],[type=file],[type=color]),select,textarea')].map((e) => [parseFloat(getComputedStyle(e).fontSize), `${e.tagName}#${e.id}.${String(e.className).slice(0, 30)} ${e.name || Object.keys(e.dataset).join(',')}`]).filter((x) => x[0] < 16);
        return { zoom, over, off, mixed, small, h: document.documentElement.scrollHeight };
      });
      if (j.axe !== false) { const a = await new AxeBuilder({ page }).analyze(); r.axe = a.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, ex: v.nodes.slice(0, 3).map((x) => `${x.target.join(" ")} :: ${(x.any[0]?.message ?? x.none[0]?.message ?? x.all[0]?.message ?? "").slice(0, 140)}`) })); }
      report[id] = { p: j.p, errs, ...r };
    } catch (e) { report[id] = { p: j.p, errs, fail: String(e).slice(0, 300) }; }
    await ctx.close();
  }
}
await Promise.all(Array.from({ length: 4 }, worker));
await browser.close();
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
