// On the live site: do the pictures people press stand still, does the player go on, and do pages open?
import { chromium, webkit, devices } from "playwright";
const out = process.argv[2], WK = process.env.ENGINE === "webkit", base = "https://kunuzalmihrab.com";
const b = WK ? await webkit.launch() : await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const ua = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/149 Version/11.1.1 Safari/605.1.15";
const c = await b.newContext({ ...devices["iPhone 15 Pro"], viewport: { width: 402, height: 700 }, userAgent: ua, locale: "ar", serviceWorkers: "block" }), p = await c.newPage();
p.on("pageerror", (e) => console.log("ERR", String(e).slice(0, 200)));
await p.addInitScript(() => { localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true })); Object.defineProperty(Navigator.prototype, "maxTouchPoints", { get: () => 5 }); });
const icons = () => p.evaluate(async () => { const r = { icons: 0, moving: 0, hidden: 0, max: 0 }; const all = [...document.querySelectorAll("main img, main .surah-num, main svg")]; const step = innerHeight * 0.8;
  for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 5000); y += step) { scrollTo({ top: y, behavior: "instant" }); await new Promise((d) => setTimeout(d, 250)); const seen = new Map(), t = performance.now();
    while (performance.now() - t < 700) { await new Promise(requestAnimationFrame); for (const el of all) { const q = el.getBoundingClientRect(); if (!q.width || q.bottom < 0 || q.top > innerHeight) continue; const s = seen.get(el) ?? [Infinity, -Infinity]; const v = q.top + scrollY + q.height / 7; seen.set(el, [Math.min(s[0], v), Math.max(s[1], v)]); } }
    for (const [el, [a, z]] of seen) { r.icons++; if (z - a > 0.3) { r.moving++; r.max = Math.max(r.max, +(z - a).toFixed(1)); } if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true })) r.hidden++; } } scrollTo({ top: 0, behavior: "instant" }); return r; });
for (const path of ["/ar", "/ar/explore", "/ar/reciters", "/ar/quran", "/ar/hifz", "/ar/books", "/ar/quran/93"]) { await p.goto(base + path, { waitUntil: "load" }); await p.waitForTimeout(1500); console.log(path, JSON.stringify(await icons())); }
await p.goto(base + "/ar", { waitUntil: "load" }); await p.waitForTimeout(1500);
console.log("float still in the page:", await p.evaluate(() => [...document.styleSheets].some((s) => { try { return [...s.cssRules].some((r) => r.name?.includes("icon-float")); } catch { return false; } })));
const at = () => p.evaluate(() => { const a = document.querySelector("audio"); return a && [a.paused, +a.currentTime.toFixed(1), a.src.slice(-30)]; });
await p.locator("[data-hero-play]").click(); await p.waitForTimeout(6000); console.log("playing", JSON.stringify(await at()));
await p.locator("main .tile-group .tile").nth(3).scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}/live-tiles.png` });
await p.locator("main .tile-group .tile").nth(3).tap(); await p.waitForURL(/reciters|radio|stories|khatma/); await p.waitForTimeout(4000); console.log("after a tile", p.url(), JSON.stringify(await at()));
await p.locator(".site-header a[href='/ar']").first().click(); await p.waitForURL(/\/ar$/); await p.waitForTimeout(1500); console.log("home again", JSON.stringify(await at()), JSON.stringify(await icons())); await p.screenshot({ path: `${out}/live-home.png` });
await b.close();
