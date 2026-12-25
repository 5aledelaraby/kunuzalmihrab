// Pictures and measures of the four additions: a = before, b = after.
import { chromium, webkit, devices } from "playwright";
import { writeFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { versions } from "./lib.mjs";
const out = process.argv[2], WK = process.env.ENGINE === "webkit";
const b = WK ? await webkit.launch() : await chromium.launch({ args: ["--ignore-certificate-errors"] });
const phone = { ...devices[WK ? "iPhone 15 Pro" : "Pixel 7"] };
const back = { "last-read": { key: "18:24", url: "/ar/quran/18#v18-24", at: 1 }, player: { recitationId: 1, surahs: [93], index: 0, time: 3 } };
const report = {};
async function open(url, saved = {}, dev = phone, me = null) {
  const c = await b.newContext({ ...dev, ignoreHTTPSErrors: true, serviceWorkers: "block", deviceScaleFactor: 2 }), p = await c.newPage();
  p.on("pageerror", (e) => console.log("ERR", url, String(e).slice(0, 200)));
  await p.addInitScript((all) => { for (const [k, v] of Object.entries(all)) localStorage.setItem(`kunuz:v1:${k}`, JSON.stringify(v)); localStorage.setItem("kunuz:v2:install", JSON.stringify({ closed: Date.now() })); }, { tour: { off: true }, ...saved });
  if (me) { await p.route("**/auth/quran/me", (r) => r.fulfill({ json: me })); await p.route("**/qf-user/**", (r) => r.fulfill({ json: { success: true, data: r.request().url().includes("streaks") ? { days: 4 } : {} } })); }
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(900);
  return [c, p];
}
const shot = (p, n) => p.screenshot({ path: `${out}/${n}.jpg`, type: "jpeg", quality: 85 });
const LANGS = ["ar", "en", "fr", "es", "id", "tr", "ur", "bn", "fa", "ms", "ru", "zh", "vi", "th", "pt", "it", "nl", "sq", "sw"];
for (const [v, base] of versions()) {
  for (const [name, saved] of [["first", {}], ["back", back], ["back-dark", { ...back, theme2: "dark" }], ["read-only", { "last-read": back["last-read"] }]]) { const [c, p] = await open(base + "/ar", saved); await shot(p, `home-${name}-${v}`); await p.locator(".hero").evaluate((e) => e.scrollIntoView()); await p.waitForTimeout(200); await shot(p, `hero-${name}-${v}`);
    if (v === "b" && name.startsWith("back")) { const a = await new AxeBuilder({ page: p }).include(".hero").analyze(); report[`axe ${name}`] = a.violations.map((x) => [x.id, x.nodes.map((n) => n.html.slice(0, 120))]); } await c.close(); }
  for (const l of LANGS) for (const w of [360, 393]) { const row = []; for (const saved of [{}, back]) { const [c, p] = await open(`${base}/${l}`, saved, { ...phone, viewport: { width: w, height: 780 } }); row.push(await p.evaluate(() => [Math.round(document.querySelector(".hero").getBoundingClientRect().height), document.documentElement.scrollWidth - innerWidth, document.querySelector(".cta").innerText.replace(/\s+/g, " ")])); if (v === "b" && w === 360 && saved === back && ["fr", "tr", "ru", "ur", "bn", "en", "sw"].includes(l)) { await p.locator(".hero").evaluate((e) => e.scrollIntoView()); await shot(p, `lang-${l}`); } await c.close(); } report[`${v} ${l} ${w}`] = row; console.log(v, l, w, JSON.stringify(row)); }
  const OFF = { enabled: true, signedIn: false }, ON = { enabled: true, signedIn: true, name: "Khaled", user: "abc123", scopes: ["note", "collection", "preference"] };
  for (const [name, me, qid] of [["out", OFF, null], ["in", ON, { user: "abc123", name: "Khaled" }]]) for (const path of ["/ar/khatma", "/ar/quran/93", "/en/khatma"]) {
    const [c, p] = await open(base + path, qid ? { qid } : {}, phone, me); const n = `set-${name}${path.replace(/\//g, "-")}-${v}`;
    await p.locator("[data-open-site-settings]:visible").first().click(); await p.waitForTimeout(700); await shot(p, `${n}-top`);
    const row = p.locator("[data-qid]:visible").first(); await row.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await shot(p, n); report[`${n} height`] = await row.evaluate((e) => Math.round(e.getBoundingClientRect().height));
    if (v === "b") { await row.locator("summary").click(); await p.waitForTimeout(300); await row.scrollIntoViewIfNeeded(); await shot(p, `${n}-open`); const a = await new AxeBuilder({ page: p }).include("[data-qid]").analyze(); report[`axe ${n}`] = a.violations.map((x) => [x.id, x.nodes.length]); }
    await c.close(); }
  { const [c, p] = await open(base + "/ar", back, { viewport: { width: 1366, height: 768 } }); await shot(p, `laptop-back-${v}`); await c.close(); }
  for (const path of ["/ar/hadith", "/fa", "/ur", "/ar/quran/93"]) { const [c, p] = await open(base + path); await shot(p, `font${path.replace(/\//g, "-")}-${v}`); report[`${v} fonts ${path}`] = await p.evaluate(() => performance.getEntriesByType("resource").filter((r) => /woff2/.test(r.name)).map((r) => [r.name.split("/").pop(), Math.round(r.encodedBodySize / 102.4) / 10])); await c.close(); }
}
writeFileSync(`${out}/seven.json`, JSON.stringify(report, null, 1)); console.log(JSON.stringify(report, null, 1));
await b.close();
