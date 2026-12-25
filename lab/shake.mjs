// Where does something tremble? Samples, frame by frame, the place of what is on the screen while the page is loading, still,
// scrolled a little and stopped, with the player open, and while the browser's bars open and close.
import { chromium, webkit, devices } from "playwright";
const out = process.argv[2], WK = process.env.ENGINE === "webkit";
const base = process.env.LIVE === "0" ? "https://localhost:4443" : "https://kunuzalmihrab.com";
const b = WK ? await webkit.launch() : await chromium.launch({ args: ["--ignore-certificate-errors", "--autoplay-policy=no-user-gesture-required"] });
const ua = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/149 Version/11.1.1 Safari/605.1.15";
const dev = { ...devices["iPhone 15 Pro"], viewport: { width: 402, height: 700 }, deviceScaleFactor: 3, locale: "ar", ignoreHTTPSErrors: true, serviceWorkers: "block", userAgent: ua };
const init = ({ tour }) => {
  if (!tour) localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true }));
  Object.defineProperty(Navigator.prototype, "maxTouchPoints", { get: () => 5 });
  window.__s = [];
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__s.push([Math.round(e.startTime), +e.value.toFixed(4), e.hadRecentInput, (e.sources ?? []).slice(0, 3).map((s) => (s.node?.className || s.node?.nodeName) + ` ${Math.round(s.previousRect.top)}>${Math.round(s.currentRect.top)}`)]); }).observe({ type: "layout-shift", buffered: true }); } catch {}
  // Samples every visible element's place in the page for ms; says which moved, how far and how many times they turned back.
  window.__watch = (ms, sel = "body *") => new Promise((done) => {
    const seen = new Map(), t0 = performance.now(); let frames = 0; const y0 = scrollY, h0 = document.documentElement.scrollHeight; let ys = new Set([y0]), hs = new Set([h0]);
    const step = () => {
      frames++; ys.add(Math.round(scrollY * 10) / 10); hs.add(document.documentElement.scrollHeight);
      for (const el of document.querySelectorAll(sel)) {
        const r = el.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) continue;
        const fixed = 0, v = r.top + scrollY + fixed; let s = seen.get(el);
        if (!s) seen.set(el, (s = { min: v, max: v, last: v, dir: 0, turns: 0, w0: r.height, wmin: r.height, wmax: r.height }));
        s.min = Math.min(s.min, v); s.max = Math.max(s.max, v); s.wmin = Math.min(s.wmin, r.height); s.wmax = Math.max(s.wmax, r.height);
        const d = Math.sign(Math.round((v - s.last) * 20)); if (d && s.dir && d !== s.dir) s.turns++; if (d) s.dir = d; s.last = v;
      }
      if (performance.now() - t0 < ms) requestAnimationFrame(step);
      else { const m = [...seen].filter(([, s]) => s.max - s.min > 0.4 || s.wmax - s.wmin > 0.4).map(([el, s]) => { const p = el.parentElement && seen.get(el.parentElement); return { el: el.tagName.toLowerCase() + "." + String(el.className?.baseVal ?? el.className).split(" ").slice(0, 2).join("."), move: +(s.max - s.min).toFixed(1), grow: +(s.wmax - s.wmin).toFixed(1), turns: s.turns, same: !!p && Math.abs(p.max - p.min - (s.max - s.min)) < 0.3 }; }).filter((x) => !x.same);
        const g = {}; for (const x of m) { const k = x.el; g[k] ??= { n: 0, move: 0, grow: 0, turns: 0 }; g[k].n++; g[k].move = Math.max(g[k].move, x.move); g[k].grow = Math.max(g[k].grow, x.grow); g[k].turns = Math.max(g[k].turns, x.turns); }
        done({ frames, scrolls: [...ys], heights: [...hs], moved: g }); }
    };
    requestAnimationFrame(step);
  });
};
const open = async (path, o = {}) => { const c = await b.newContext(dev), p = await c.newPage(); p.on("pageerror", (e) => console.log("ERR", String(e).slice(0, 200))); await p.addInitScript(init, o); await p.goto(base + path, { waitUntil: "commit" }); return [c, p]; };
const say = (n, r) => console.log(n, JSON.stringify(r));
{ const [c, p] = await open("/ar", { tour: true }); await p.waitForSelector(".hero"); say("home loading", await p.evaluate(() => window.__watch(4500))); await p.screenshot({ path: `${out}/home-first.png` }); say("shifts", await p.evaluate(() => window.__s)); await c.close(); }
{ const [c, p] = await open("/ar"); await p.waitForLoadState("load"); await p.waitForTimeout(2500); say("home still", await p.evaluate(() => window.__watch(3000))); await p.screenshot({ path: `${out}/home.png` });
  // what moves by itself while the page is dragged by 4 px at a time: the difference from the page's own movement
  const drift = await p.evaluate(async () => { const o = {}; const list = [...document.querySelectorAll(".site-header, .hero-card, .ig, .daily, .daily-text, .sections-title, .tile, .tile-group-title, .home-topics, .now > li, .pillars > li, .tabbar")]; const start = new Map();
    for (let y = 0; y < document.documentElement.scrollHeight - innerHeight; y += 6) { scrollTo({ top: y, behavior: "instant" }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); for (const el of list) { const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue; const v = r.top + scrollY, k = el; const s = start.get(k) ?? { min: v, max: v }; s.min = Math.min(s.min, v); s.max = Math.max(s.max, v); start.set(k, s); } }
    for (const [el, s] of start) { const k = String(el.className || el.parentElement.className).split(" ").slice(0, 2).join("."); o[k] = Math.max(o[k] ?? 0, +(s.max - s.min).toFixed(1)); } return o; }); say("own movement during scroll", drift);
  // the browser's bars closing and opening
  await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await p.waitForTimeout(400);
  const at = () => p.evaluate(() => Object.fromEntries([".hero-card", ".daily", ".daily-text", ".sections-title"].map((s) => [s, +(document.querySelector(s).getBoundingClientRect().top + scrollY).toFixed(1)])));
  const v = []; for (const h of [640, 660, 680, 700, 720, 740, 760]) { await p.setViewportSize({ width: 402, height: h }); await p.waitForTimeout(150); v.push([h, await at()]); } say("bars", v); await p.setViewportSize({ width: 402, height: 700 });
  // stops at many places: does anything go on moving?
  for (const y of [40, 90, 130, 161, 166, 172, 220, 300, 420, 640, 900, 1300]) { await p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y); await p.waitForTimeout(500); const r = await p.evaluate(() => window.__watch(500)); const m = Object.fromEntries(Object.entries(r.moved).filter(([k]) => !/cicon|tile-icon/.test(k))); if (r.scrolls.length > 1 || r.heights.length > 1 || Object.keys(m).length) say(`home stop ${y}`, { ...r, moved: m }); }
  await c.close(); }
{ const [c, p] = await open("/ar"); await p.waitForLoadState("load"); await p.waitForTimeout(2000); await p.locator("[data-hero-play]").click(); say("home, player opens", await p.evaluate(() => window.__watch(3500))); await p.waitForTimeout(1500); say("home, playing", await p.evaluate(() => window.__watch(3000))); await p.screenshot({ path: `${out}/home-player.png` });
  await p.evaluate(() => scrollTo({ top: 500, behavior: "instant" })); await p.waitForTimeout(500); say("home, playing, lower", await p.evaluate(() => window.__watch(3000))); await c.close(); }
for (const path of ["/ar/quran/7", "/ar/quran/18"]) { const [c, p] = await open(path); await p.waitForLoadState("load"); await p.waitForTimeout(2500); say(path + " still", await p.evaluate(() => window.__watch(1500)));
  const bad = []; for (let y = 0; y <= 420; y += 5) { await p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y); await p.waitForTimeout(120); const r = await p.evaluate(() => window.__watch(200)); if (r.scrolls.length > 1 || r.heights.length > 1 || Object.keys(r.moved).length) bad.push([y, r]); } say(path + " stops", bad.slice(0, 6)); console.log(path, "bad stops", bad.length);
  await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); await p.waitForTimeout(300); await p.locator("main [data-play-surah]").first().click().catch((e) => console.log(String(e).slice(0, 100))); await p.waitForTimeout(3500); say(path + " playing", await p.evaluate(() => window.__watch(4000))); await p.screenshot({ path: `${out}/surah-player${path.slice(-2)}.png` }); await c.close(); }
await b.close();
