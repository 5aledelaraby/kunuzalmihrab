// The three changes the owner picked: pictures, order, layout shift, and where the «back to the top» button stands.
import { chromium, webkit, devices } from "playwright";
import { pages, versions } from "./lib.mjs";
const out = process.argv[2], WK = process.env.ENGINE === "webkit";
const b = WK ? await webkit.launch() : await chromium.launch({ args: ["--ignore-certificate-errors", "--autoplay-policy=no-user-gesture-required"] });
const phone = { ...devices[WK ? "iPhone 15 Pro" : "Pixel 7"], deviceScaleFactor: 2 }, small = { ...phone, viewport: { width: 340, height: 600 } }, laptop = { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 };
const open = async (dev, url, theme) => {
  const c = await b.newContext({ ...dev, ignoreHTTPSErrors: true, serviceWorkers: "block", locale: "ar" }), p = await c.newPage();
  p.on("pageerror", (e) => console.log("ERR", url, String(e).slice(0, 200)));
  await p.route("**/*.mp3", (r) => r.fulfill({ status: 200, contentType: "audio/mpeg", body: "" }));
  await p.addInitScript((t) => { if (t) localStorage.setItem("kunuz:v1:theme2", JSON.stringify(t)); localStorage.setItem("kunuz:v2:install", JSON.stringify({ closed: Date.now() })); localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true }));
    window.__s = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__s.push([+e.value.toFixed(4), (e.sources ?? []).slice(0, 3).map((s) => s.node?.className ?? s.node?.nodeName)]); }).observe({ type: "layout-shift", buffered: true }); } catch {} }, theme);
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(1500);
  return [c, p];
};
const shot = (p, n) => p.screenshot({ path: `${out}/${n}.jpg`, type: "jpeg", quality: 82 });
const tall = (p, n, w, h) => p.screenshot({ path: `${out}/${n}.jpg`, type: "jpeg", quality: 75, fullPage: true, clip: { x: 0, y: 0, width: w, height: h } });
const S = pages("shots").find((x) => x.includes("/stories/")) ?? "/ar/stories/adam";
const only = versions();
for (const [v, base] of only) for (const [dn, dev] of [["phone", phone], ["small", small], ["laptop", laptop]]) for (const t of dn === "phone" ? [null, "dark"] : [null]) {
  const id = `${v}-${dn}-${t ?? "light"}`;
  { const [c, p] = await open(dev, base + "/ar", t); await shot(p, `${id}-home`); await p.evaluate(() => (document.documentElement.dataset.tiles = "in")); await p.waitForTimeout(500);
    const w = dev.viewport.width; await tall(p, `${id}-home-tall`, w, 1900); console.log(id, "home shifts", JSON.stringify(await p.evaluate(() => window.__s))); 
    if (dn === "phone" && v === "b") { await p.locator("main [data-install-guide] summary").first().click(); await p.waitForTimeout(300); await tall(p, `${id}-home-open`, w, 1400); }
    await c.close(); }
  for (const [n, path] of []) { const [c, p] = await open(dev, base + path, t); await shot(p, `${id}-${n}`); await c.close(); }
}
{ const base = only.at(-1)[1];
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/149 Version/11.1.1 Safari/605.1.15", droid = devices["Pixel 7"].userAgent, ios = devices["iPhone 15 Pro"].userAgent;
  for (const [n, dev, ua, loc, t] of [["iphone", phone, ios, "ar"], ["iphone-dark", phone, ios, "ar", "dark"], ["chrome-on-iphone", phone, mac, "ar"], ["android", phone, droid, "ar"], ["facebook", phone, ios + " [FBAN/FBIOS;FBAV/500]", "ar"], ["laptop", laptop, undefined, "ar"], ["iphone-ru", small, ios, "ru"], ["iphone-ur", small, ios, "ur"]]) {
    const [c, p] = await open({ ...dev, ...(ua ? { userAgent: ua } : {}) }, base + `/${loc}/contact`, t);
    await p.locator("main [data-install-guide] summary").first().click(); await p.waitForTimeout(300); await shot(p, `install-${n}`);
    console.log("install", n, JSON.stringify(await p.evaluate(() => [document.documentElement.dataset.device, document.documentElement.dataset.install, [...document.querySelectorAll("main [data-install-guide] [data-ig-platform]")].filter((x) => x.checkVisibility()).map((x) => x.innerText.replace(/\n+/g, " | "))])));
    if (n === "android") { await p.evaluate(() => dispatchEvent(Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt: async () => {}, userChoice: Promise.resolve({ outcome: "dismissed" }) }))); await p.waitForTimeout(300); await shot(p, "install-android-offer"); }
    if (n === "iphone" || n === "laptop") { await p.goto(base + "/ar/install", { waitUntil: "load" }); await p.waitForTimeout(800); await p.screenshot({ path: `${out}/install-page-${n}.jpg`, type: "jpeg", quality: 75, fullPage: true }); }
    await c.close();
  } }
const [v, base] = only.at(-1);
for (const [dn, dev] of [["phone", phone], ["small", small], ["laptop", laptop]]) for (const path of ["/ar", "/ar/quran/2", "/en/quran/2", "/ar/quran/page/3", "/ar/quran/juz/1", "/ar/reciters", "/ar/quran", ...pages("shots").filter((x) => /hadith\/.+\/|encyclopedia\/|adhkar|asmaa/.test(x)).slice(0, 5), "/ar/books/riyad-salihin"]) for (const play of path === "/ar/quran/2" ? [0, 1] : [0]) {
  const [c, p] = await open(dev, base + path);
  const id = `${dn}${play ? "-play" : ""}-${path.replace(/[^a-z0-9]+/gi, "_")}`;
  if (play) { await p.locator("[data-play-surah]").first().click().catch((e) => console.log(String(e).slice(0, 100))); await p.waitForTimeout(800); }
  const by = async (d) => p.evaluate(async (d) => { for (let i = 0; i < 6; i++) { dispatchEvent(new Event("touchmove")); scrollBy({ top: d / 6, behavior: "instant" }); await new Promise((r) => setTimeout(r, 30)); } }, d);
  await by(2200);
  const r = { ready: 0, none: 0, bad: [], up: {} };
  for (let i = 0; i < 16; i++) {
    await by(i % 4 === 3 ? -213 : 371); await p.waitForTimeout(420);
    const x = await p.evaluate(() => { const b = document.querySelector("[data-to-top]"); if (b.dataset.toTop !== "ready") return { s: b.dataset.toTop, y: scrollY, h: document.documentElement.scrollHeight };
      const r = b.getBoundingClientRect(), bad = []; for (const el of document.querySelectorAll("a,button,summary,input,select,.player,.tabbar")) { if (el === b || !el.checkVisibility?.({ visibilityProperty: true })) continue; for (const o of el.getClientRects()) if (o.width && o.left < r.right - 2 && o.right > r.left + 2 && o.top < r.bottom - 2 && o.bottom > r.top + 2) bad.push(el.outerHTML.slice(0, 90)); }
      return { s: "ready", b: Math.round(innerHeight - r.bottom), bad, out: r.left < 0 || r.right > innerWidth }; });
    if (x.s === "ready") { r.ready++; r.up[x.b] = (r.up[x.b] ?? 0) + 1; if (x.bad.length || x.out) r.bad.push(x); if (r.ready === 3) await shot(p, `top-${id}`); } else { r.none++; r.last = x; }
  }
  await p.waitForTimeout(2900); r.after = await p.evaluate(() => document.querySelector("[data-to-top]").dataset.toTop);
  await by(-120); await p.waitForTimeout(400);
  const ok = await p.evaluate(() => { const b = document.querySelector("[data-to-top]"); if (b.dataset.toTop !== "ready") return "not there"; b.click(); return "pressed"; });
  await p.waitForTimeout(1500); r.press = [ok, await p.evaluate(() => scrollY)];
  console.log(id, JSON.stringify(r)); await c.close();
}
await b.close();
