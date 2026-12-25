// Every surah's last line in the mushaf view, before and after, at phone, tablet and laptop widths: is anything past the line's edges?
import { chromium, webkit } from "playwright";
import { versions } from "./lib.mjs";
const out = process.argv[2], WK = process.env.ENGINE === "webkit";
const b = WK ? await webkit.launch() : await chromium.launch({ args: ["--ignore-certificate-errors"] });
const cache = new Map(); let from = {};
const data = (path) => { if (!cache.has(path)) cache.set(path, (async () => {
  for (const base of ["https://kunuzalmihrab.com/qf", "https://api.quran.com/api/v4"]) for (let i = 0; i < 3; i++) try { const r = await fetch(base + path, { headers: { accept: "application/json" } }); const j = await r.json(); if (j.verses) { from[base] = (from[base] ?? 0) + 1; return j; } } catch { await new Promise((r) => setTimeout(r, 800)); }
  return null; })()); return cache.get(path); };
const W = [320, 360, 393, 768, 1366], res = {};
const measure = () => { const boxes = [...document.querySelectorAll("[data-mushaf]")], box = window.__last ?? boxes.at(-1); const row = [...box.querySelectorAll(".mushaf-line")].filter((r) => r.querySelector(".mw")).at(-1); const f = row.getBoundingClientRect(), ws = [...row.querySelectorAll(".mw")].map((x) => x.getBoundingClientRect());
  let all = 0; for (const r of box.querySelectorAll(".mushaf-line:not(.is-short)")) { const g = r.getBoundingClientRect(); for (const x of r.querySelectorAll(".mw")) { const q = x.getBoundingClientRect(); all = Math.max(all, g.left - q.left, q.right - g.right); } }
  return { n: ws.length, short: row.classList.contains("is-short"), cut: +Math.max(f.left - Math.min(...ws.map((x) => x.left)), Math.max(...ws.map((x) => x.right)) - f.right).toFixed(1), full: +(ws.reduce((s, x) => s + x.width, 0) / f.width).toFixed(3), others: +all.toFixed(1), l: ws.map((x) => Math.round(x.left * 10) / 10) }; };
const list = Array.from({ length: 114 }, (_, i) => i + 1);
for (const [v, base] of versions()) { res[v] = {}; const todo = [...list];
  await Promise.all([1, 2, 3, 4].map(async () => { const c = await b.newContext({ ignoreHTTPSErrors: true, serviceWorkers: "block", locale: "ar", viewport: { width: 393, height: 800 }, deviceScaleFactor: 2 });
    await c.route("**/qf/**", async (r) => { const u = new URL(r.request().url()); const j = await data(u.pathname.replace("/qf", "") + u.search); return j ? r.fulfill({ json: j }) : r.abort(); });
    await c.addInitScript(() => { localStorage.setItem("kunuz:v1:page-view", "mushaf"); localStorage.setItem("kunuz:v2:install", JSON.stringify({ closed: Date.now() })); localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true })); });
    const p = await c.newPage(); p.on("pageerror", (e) => console.log("ERR", v, String(e).slice(0, 160)));
    for (let s; (s = todo.shift()); ) try { await p.setViewportSize({ width: 393, height: 800 }); await p.goto(`${base}/ar/quran/${s}`, { waitUntil: "domcontentloaded" });
      const last = p.locator("[data-mushaf]").last(); await last.waitFor({ state: "attached" }); await p.waitForTimeout(300); await last.evaluate((x) => x.scrollIntoView()); 
      await p.waitForFunction(() => [...document.querySelectorAll("[data-mushaf]")].at(-1).querySelector(".is-qcf"), null, { timeout: 20000 }); await p.waitForTimeout(150);
      const r = {}; for (const w of W) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(120); r[w] = await p.evaluate(measure); }
      res[v][s] = r;
      if ([67, 2, 18, 36, 55, 112].includes(s)) { await p.setViewportSize({ width: 393, height: 800 }); await p.waitForTimeout(150); await last.evaluate((x) => x.scrollIntoView({ block: "end" })); await p.waitForTimeout(300); await last.screenshot({ path: `${out}/${v}-${s}.jpg`, type: "jpeg", quality: 85 }); }
    } catch (e) { console.log("FAIL", v, s, String(e).slice(0, 200)); }
    await c.close(); })); }
console.log("data from", JSON.stringify(from));
const { writeFileSync } = await import("node:fs"); writeFileSync(`${out}/lines.json`, JSON.stringify(res));
for (const v of Object.keys(res)) for (const w of W) { const cut = Object.entries(res[v]).filter(([, r]) => r[w].cut > 0.6); console.log(v, w, "measured", Object.keys(res[v]).length, "cut", cut.length, "worst", Math.max(0, ...cut.map(([, r]) => r[w].cut)), "surahs", cut.map(([s]) => s).join(","), "| other lines past the edge", Object.entries(res[v]).filter(([, r]) => r[w].others > 0.6).map(([s, r]) => `${s}:${r[w].others}`).join(",")); }
if (res.b) for (const w of W) { const moved = Object.keys(res.b).filter((s) => res.a[s] && res.a[s][w].cut <= 0.6 && res.b[s][w].l.some((x, i) => Math.abs(x - res.a[s][w].l[i]) > 0.6)); console.log("changed though it was not cut", w, moved.join(",")); }
// «التسميع» draws the same lines another way: the same words in its own box.
{ const [v, base] = versions().at(-1); const c = await b.newContext({ ignoreHTTPSErrors: true, serviceWorkers: "block", viewport: { width: 393, height: 800 } }), p = await c.newPage(); await p.goto(`${base}/ar/hifz`, { waitUntil: "load" }); await p.waitForTimeout(800);
  await p.click("[data-group=tmode] [data-v=reveal]"); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector("[data-hifz-start], [data-test-start]")?.click()); await p.waitForTimeout(1500);
  const host = await p.evaluate(() => { const box = document.querySelector("[data-reveal]"); box.hidden = false; const h = box.querySelector("[data-reveal-text]"); h.classList.add("hz-mushaf"); const up = []; for (let e = h; e; e = e.parentElement) if (getComputedStyle(e).display === "none") up.push(e.className || e.tagName); return [h.getBoundingClientRect().width, up]; });
  console.log("hifz box", JSON.stringify(host)); const cuts = {};
  for (const s of list) { const pg = await (async () => { const j = await data(`/verses/by_chapter/${s}?words=true&word_fields=code_v2,line_number,page_number&mushaf=1&per_page=50&page=${Math.ceil([0,7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6][s]/50)}`); return j?.verses; })(); if (!pg) { console.log("no data", s); continue; }
    const ws = pg.flatMap((x) => x.words), e = ws.at(-1), line = ws.filter((x) => x.page_number === e.page_number && x.line_number === e.line_number);
    for (const w of W) { await p.setViewportSize({ width: w, height: 800 }); const cut = await p.evaluate(async ([page, codes]) => { const h = document.querySelector("[data-reveal-text]"), fam = `qcf-p${page}`; if (![...document.fonts].some((f) => f.family === fam)) { const f = new FontFace(fam, `url(https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p${page}.woff2)`); await f.load(); document.fonts.add(f); }
        const row = document.createElement("div"); row.className = "mushaf-line hz-mline is-short"; codes.forEach((t, i) => { const x = document.createElement("span"); x.className = i === codes.length - 1 ? "hz-end hz-qcf" : "hz-w hz-qcf"; x.textContent = t; x.style.fontFamily = `${fam}, UthmanicHafs, serif`; row.append(x); }); h.replaceChildren(row); const f = row.getBoundingClientRect(), r = [...row.children].map((x) => x.getBoundingClientRect()); return Math.max(f.left - Math.min(...r.map((x) => x.left)), Math.max(...r.map((x) => x.right)) - f.right); }, [e.page_number, line.map((x) => x.code_v2)]); if (cut > 0.6) (cuts[w] ??= {})[s] = +cut.toFixed(1); } }
  await p.setViewportSize({ width: 393, height: 800 }); await p.screenshot({ path: `${out}/hifz.jpg`, type: "jpeg", quality: 70 }); console.log("hifz cut", JSON.stringify(cuts)); await c.close(); }
await b.close();
