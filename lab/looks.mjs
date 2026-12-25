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
  const c = await b.newContext({ ...sizes[size], locale: loc, ignoreHTTPSErrors: true, serviceWorkers: "block" }), p = await c.newPage(); const id = `${look}-${theme}-${size}-${loc}${back ? "" : "-new"}`;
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
await b.close();
