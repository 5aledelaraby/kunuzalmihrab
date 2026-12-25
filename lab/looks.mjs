// Three directions for the home page, drawn on the built page itself (its own words, links, icons and saved places).
import { chromium, webkit, devices } from "playwright";
import { versions } from "./lib.mjs";
import { looks } from "./looks-css.mjs";
const out = process.argv[2], WK = process.env.ENGINE === "webkit";
const b = WK ? await webkit.launch() : await chromium.launch({ args: ["--ignore-certificate-errors"] });
const [, base] = versions().at(-1);
const sizes = { phone: { ...devices["iPhone 15 Pro"], viewport: { width: 402, height: 700 }, deviceScaleFactor: 2 }, small: { ...devices["iPhone 15 Pro"], viewport: { width: 340, height: 640 }, deviceScaleFactor: 2 }, laptop: { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 } };
const jobs = [];
for (const look of ["now", ...Object.keys(looks)]) { for (const theme of ["light", "dark"]) jobs.push([look, theme, "phone", "ar", true]); jobs.push([look, "light", "laptop", "ar", true], [look, "light", "small", "ar", true]); if (look !== "now") jobs.push([look, "light", "phone", "en", true], [look, "light", "phone", "ar", false]); }
await Promise.all([0, 1, 2, 3].map(async (n) => { for (const [look, theme, size, loc, back] of jobs.filter((_, i) => i % 4 === n)) {
  const c = await b.newContext({ ...sizes[size], locale: loc, timezoneId: "Asia/Ho_Chi_Minh", ignoreHTTPSErrors: true, serviceWorkers: "block" }), p = await c.newPage(); const id = `${look}-${theme}-${size}-${loc}${back ? "" : "-new"}`;
  p.on("pageerror", (e) => console.log("ERR", id, String(e).slice(0, 200)));
  await p.addInitScript(([t, back]) => { const s = (k, v) => localStorage.setItem("kunuz:" + k, JSON.stringify(v)); if (t === "dark") s("v1:theme2", t); s("v1:tour", { off: true }); s("v2:install", { closed: Date.now() }); if (back) { s("v1:last-read", { key: "18:24", url: "/ar/quran/18#v18-24" }); s("v1:player", { recitationId: 123, surahs: [93], index: 0 }); } }, [theme, back]);
  await p.goto(`${base}/${loc}`, { waitUntil: "load" }); await p.waitForTimeout(900);
  await p.addStyleTag({ content: "html[data-tiles] .tiles > li{opacity:1!important;animation:none!important}.cicon,.tile-icon::after{animation:none!important}.tile-icon.cl::after{display:none!important}*{animation-timeline:auto!important}main :is(.daily,.home-topics,.now > li,.pillars > li){animation:none!important}" });
  if (look !== "now") { await p.evaluate(looks[look].dom ?? "0"); await p.addStyleTag({ content: looks[look].css }); }
  // the pictures below the first screen are lazy
  await p.evaluate(async () => { for (const i of document.querySelectorAll("img.cicon")) { i.loading = "eager"; } await Promise.all([...document.images].slice(0, 60).map((i) => i.decode().catch(() => {}))); await document.fonts.ready; });
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/${id}-first.png` });
  const w = sizes[size].viewport.width;
  await p.addStyleTag({ content: ".tabbar,.player,.ib{display:none!important}" });
  await p.screenshot({ path: `${out}/${id}-tall.png`, fullPage: true, clip: { x: 0, y: 0, width: w, height: size === "laptop" ? 1500 : 1900 } });
  console.log(id, JSON.stringify(await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h: document.documentElement.scrollHeight, daily: Math.round(document.querySelector(".daily").getBoundingClientRect().top), tiles: Math.round(document.querySelector("[data-tiles-root]").getBoundingClientRect().top) }))));
  await c.close();
} }));
// The pictures for the owner: today beside the new, light and dark, with the site's own face for the words.
{ const { readFileSync, existsSync } = await import("node:fs"); const img = (n, h) => `<div class="s" style="height:${h}px"><img src="data:image/png;base64,${readFileSync(`${out}/${n}.png`).toString("base64")}"></div>`;
  const c = await b.newContext({ viewport: { width: 1760, height: 1000 }, deviceScaleFactor: 1.25, ignoreHTTPSErrors: true }), p = await c.newPage(); await p.goto(`${base}/ar/contact`, { waitUntil: "load" });
  const css = `<style>body{margin:0;background:#e9ece9;font-family:"IBM Plex Sans Arabic",sans-serif;color:#14211c}#w{display:inline-block;padding:32px 32px 40px}h1{margin:0 0 20px;font-size:38px;font-weight:600}.r{display:flex;gap:24px}figure{margin:0}figcaption{font-size:25px;font-weight:600;margin-block-end:10px}.s{inline-size:402px;overflow:hidden;border-radius:26px;box-shadow:0 10px 30px -14px rgb(0 0 0/.45)}.s img{inline-size:402px;display:block}.n figcaption{color:#0F6B56}</style>`;
  const draw = async (name, html) => { await p.evaluate((h) => { document.body.innerHTML = h; }, css + `<div id="w" dir="rtl">${html}</div>`); await p.waitForTimeout(500); await p.locator("#w").screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 86 }); };
  const fig = (cap, n, h, neu) => `<figure class="${neu ? "n" : ""}"><figcaption>${cap}</figcaption>${img(n, h)}</figure>`;
  const T = { mihrab: "1. المحراب", board: "2. اللوحة", page: "3. الصفحة الهادية" };
  for (const [k, t] of Object.entries(T)) await draw(`pick-${k}`, `<h1>${t}</h1><div class="r">${fig("دلوقتي", "now-light-phone-ar-tall", 1560)}${fig("الجديد", `${k}-light-phone-ar-tall`, 1560, 1)}${fig("دلوقتي، غامق", "now-dark-phone-ar-tall", 1560)}${fig("الجديد، غامق", `${k}-dark-phone-ar-tall`, 1560, 1)}</div>`);
  await draw("pick-all", `<div class="r">${fig("دلوقتي", "now-light-phone-ar-tall", 760)}${Object.entries(T).map(([k, t]) => fig(t, `${k}-light-phone-ar-tall`, 760, 1)).join("")}</div>`);
}
await b.close();
