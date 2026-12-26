import { chromium, webkit, devices } from "playwright";
import { PAGES } from "./pages.mjs";
import { readFileSync } from "node:fs";
const RUN = JSON.parse(readFileSync("lab/run.json", "utf8")), ONLY = RUN.only, WK = process.env.ENGINE === "webkit", TAG = WK ? "w" : "";
const out = process.argv[2], base = process.env.BASE ?? "https://kunuzalmihrab.com", P = +process.env.PART, N = +process.env.PARTS;
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
const b = await (WK ? webkit : chromium).launch();
const phone = { ...devices["iPhone 15 Pro"], viewport: { width: 402, height: 780 }, deviceScaleFactor: 1.5 }, laptop = { viewport: { width: 1366, height: 850 }, deviceScaleFactor: 1 };
const open = async (dev, dark) => { const c = await b.newContext({ ...dev, serviceWorkers: "block", locale: "ar", ignoreHTTPSErrors: true }), p = await c.newPage(); p.on("pageerror", (e) => console.log("ERR", p.url(), String(e).slice(0, 160)));
  await p.addInitScript((d) => { localStorage.setItem("kunuz:v1:tour", '{"off":true}'); localStorage.setItem("kunuz:v2:install", JSON.stringify({ closed: Date.now() })); if (d) localStorage.setItem("kunuz:v1:theme2", JSON.stringify(d === true ? "dark" : d)); }, dark); return p; };
const find = async ([n, path, re]) => { if (!re) return path; const h = await (await fetch(base + path)).text(); for (const m of h.matchAll(/href="([^"]+)"/g)) { const x = re.exec(m[1]); if (x && x[0] === m[1].split(/[?#]/)[0]) return x[0]; } console.log("NOLINK", n); return null; };
const mine = PAGES.filter((x) => !ONLY || ONLY.includes(x[0])).filter((_, i) => i % N === P), H = 1650, info = {};
const px = await open(phone, false), pd = await open(phone, true), pl = await open(laptop, false);
const go = async (p, path) => { const r = await p.goto(base + path, { waitUntil: "load" }).catch((e) => console.log("FAIL", path, String(e).slice(0, 90))); await p.waitForTimeout(1600); return r?.status(); };
const tall = async (p, f, w, h) => { const full = await p.evaluate(() => document.documentElement.scrollHeight); await p.addStyleTag({ content: ".tabbar{display:none!important}.site-header,.reader-bar{position:relative!important;animation:none!important}" }).catch(() => {}); await p.screenshot({ path: `${out}/${TAG}${f}.jpg`, type: "jpeg", quality: 82, fullPage: true, clip: { x: 0, y: 0, width: w, height: Math.min(h, full) } }); };
const census = () => { const q = (s) => [...document.querySelectorAll(s)], cs = getComputedStyle, r = (e) => { const x = e.getBoundingClientRect(); return [x.left, x.top + scrollY, x.width, x.height].map(Math.round); };
  const h1 = document.querySelector("main h1"), rad = {}, col = {};
  for (const e of document.querySelectorAll("main *")) { const c = cs(e), b = e.getBoundingClientRect(); if (b.width < 60 || b.height < 24) continue; const bg = c.backgroundColor; if (bg !== "rgba(0, 0, 0, 0)" || c.borderTopWidth !== "0px") { const k = `${c.borderTopLeftRadius}|${bg}|${c.borderTopWidth !== "0px" ? c.borderTopColor : "-"}|${c.boxShadow === "none" ? "-" : "sh"}`; rad[k] = (rad[k] ?? 0) + 1; } }
  return { over: document.documentElement.scrollWidth - innerWidth, h1: h1 && [h1.textContent.trim().slice(0, 30), cs(h1).fontSize, cs(h1).color, cs(h1).textAlign, ...r(h1)], boxes: Object.entries(rad).sort((a, b) => b[1] - a[1]).slice(0, 7), small: q("main a, main button, main summary").filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.height && b.height < 30 && cs(e).display !== "inline"; }).slice(0, 4).map((e) => (e.className || e.tagName) + ":" + Math.round(e.getBoundingClientRect().height)), first: q("main > *").slice(0, 5).map((e) => e.tagName + "." + String(e.className).slice(0, 40)) }; };
for (const pg of mine) { const path = await find(pg); if (!path) continue; const n = pg[0], s = await go(px, path); info[n] = path; await tall(px, `p-${n}`, 402, H); console.log("PAGE", n, path, s, JSON.stringify(await px.evaluate(census)));
  await go(pd, path); await tall(pd, `d-${n}`, 402, H); await go(pl, path); await tall(pl, `l-${n}`, 1366, 1400);
  if (["quran","surah18","explore","hifz","prayer","adhkar","books","search","reciters","qibla","hijri","games","khatma","contact","ayah","tajweed","reciter"].includes(n)) { await go(px, path.replace(/^\/ar/, "/en")); await tall(px, `e-${n}`, 402, H); } }
if (P === 0) for (const dark of [false, true]) { const p = dark ? pd : px, t = dark ? "d" : "p"; const st = async (n, f) => { try { await f(); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/${t}-x-${n}.jpg`, type: "jpeg", quality: 85 }); } catch (e) { console.log("STATE", n, String(e).slice(0, 200)); } };
  await go(p, "/ar/khatma"); await st("settings", () => p.locator("[data-open-site-settings]:visible").first().tap());
  await go(p, "/ar/khatma"); await st("lang", () => p.locator("header .lang-pick > summary").tap());
  await go(p, "/ar/khatma"); await st("menu", () => p.locator(".tab-more > summary").tap());
  await go(p, "/ar/quran/18"); await st("reader-settings", () => p.locator("[data-open-site-settings]:visible").first().tap());
  await go(p, "/ar/quran/18"); await st("playing", async () => { await p.locator('[data-play-ayah="18:1"]').first().evaluate((x) => x.click()); await p.waitForTimeout(6000); });
  await st("player-full", () => p.locator('[data-testid="player-expand"]').tap()); 
  await go(p, "/ar/quran/18"); await st("ayah-menu", () => p.locator(".ab-more summary, .ab-more, .ayah details summary").first().tap());
  await go(p, "/ar/quran/18"); await st("reciter-list", () => p.locator("[data-recitation-picker] > summary").first().tap()); }
if (P === 1 || N === 1) { const p = await open(phone, "sepia"); for (const [n, path] of [["surah18", "/ar/quran/18"], ["book", "/ar/books/riyad-salihin"], ["qpage", "/ar/quran/page/2"]]) { await go(p, path); await tall(p, `s-${n}`, 402, H); } }
console.log("DONE", Object.keys(info).length); await b.close();
