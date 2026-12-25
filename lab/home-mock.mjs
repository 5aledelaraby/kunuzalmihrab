// The owner's brief of 26 Dec for the home page, drawn as a picture on the built page (its own fonts, header, bars and footer).
import { chromium, devices } from "playwright";
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { brotliCompressSync, constants } from "node:zlib";
import { versions, D } from "./lib.mjs";
const out = process.argv[2], base = versions().at(-1)[1];
const b64 = (f, t = "image/webp") => `data:${t};base64,${readFileSync(f).toString("base64")}`;
const real = existsSync("lab/hero-1600.webp");
const hero = real ? b64("lab/hero-1600.webp") : `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900"><defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9efe9"/><stop offset="1" stop-color="#cfddd5"/></linearGradient><radialGradient id="g" cx=".5" cy=".45" r=".45"><stop offset="0" stop-color="#fff6df"/><stop offset="1" stop-color="#fff6df" stop-opacity="0"/></radialGradient></defs><rect width="1600" height="900" fill="url(#a)"/><path d="M520 900V430C520 260 690 210 800 80c110 130 280 180 280 350v470Z" fill="#b9cdc3"/><path d="M590 900V450C590 310 720 270 800 170c80 100 210 140 210 280v450Z" fill="#f4eddb"/><rect width="1600" height="900" fill="url(#g)"/></svg>`).toString("base64")}`;
const icon = (n) => (existsSync(`lab/icon-${n}.webp`) ? b64(`lab/icon-${n}.webp`) : b64(`${D.a}/icons/s/${n}.webp`));
const W = {
  ar: { line: "القرآن الكريم وعلومه، قراءةً واستماعًا وحفظًا", read: "اقرأ", hear: "اسمع", blocks: [["/ar/hifz", "memorisation", "احفظ وسمّع"], ["/ar/prayer", "prayer-times", "مواقيت الصلاة"], ["/ar/adhkar", "adhkar", "الأذكار"], ["/ar/hadith", "hadith", "الأحاديث"]] },
};
const css = `
main#content{padding:0!important}
.h{--g:8px;color:var(--color-text)}
.h *{box-sizing:border-box}
.h-first{position:relative;isolation:isolate;overflow:hidden;display:grid;align-content:end;justify-items:center;text-align:center;block-size:clamp(480px,calc(100svh - 112px),680px);margin-block-end:32px;padding:0 16px 24px;background:linear-gradient(180deg,#17473A,#0B2A21);color:#F6F2E9;--logo-ink:#F6F2E9}
.h-pic{position:absolute;z-index:-1;inset-block-start:0;left:0;inline-size:100%;block-size:calc(100% - 168px);object-fit:cover;object-position:0 0;-webkit-mask-image:linear-gradient(#000 70%,transparent 95%);mask-image:linear-gradient(#000 70%,transparent 95%)}
.h-words{display:grid;justify-items:center;inline-size:100%}
.h h1{margin:0;line-height:0}.h h1 .wordmark{block-size:64px;inline-size:auto}
.h-line{margin:8px 0 0;font-size:16px;line-height:24px;color:#D5E2DB}
.h-cta{display:grid;grid-template-columns:1fr 1fr;gap:16px;inline-size:100%;max-inline-size:400px;margin-block-start:24px}
.b{display:flex;align-items:center;justify-content:center;gap:8px;block-size:56px;padding-inline:16px;border:1px solid transparent;border-radius:16px;font-family:inherit;font-weight:600;font-size:20px;line-height:24px;text-decoration:none;background:var(--color-primary);color:var(--color-on-primary)}
.b svg{inline-size:24px;block-size:24px;flex:none}
.b.two{background:transparent;color:var(--color-text);border-color:color-mix(in srgb,var(--color-text) 32%,transparent)}
.h-first .b{background:#F6F2E9;color:#123F35}.h-first .b.two{background:transparent;color:#F6F2E9;border-color:rgb(246 242 233/.5)}
.b.b.press{transform:scale(.97);background:#D9D3C4}.b.b.two.press{background:rgb(246 242 233/.18);border-color:#F6F2E9}
.b.load{opacity:.92}.b .sp{inline-size:20px;block-size:20px;border-radius:50%;border:2px solid currentColor;border-inline-start-color:transparent}
.b.b.b.err{background:transparent;color:#FFB4AB;border-color:#FFB4AB}
.b.b.b.none{background:rgb(255 255 255/.08);color:#B9CBC2;border-color:transparent}
.b small{font-size:16px;font-weight:600}
.h-four{display:grid;grid-template-columns:1fr 1fr;gap:16px;list-style:none;margin:0;padding:0 16px 64px}
.h-four a{display:grid;justify-items:center;align-content:center;gap:16px;block-size:160px;border-radius:16px;background:var(--color-surface);color:var(--color-text);text-decoration:none;font-size:16px;line-height:24px;font-weight:600}
.h-four img{inline-size:72px;block-size:72px}
.site-header.site-header{background:#17473A!important;border-color:transparent!important;box-shadow:none!important;animation:none!important;color:#F6F2E9;--logo-ink:#F6F2E9;--logo-paper:#17473A}.site-header.site-header nav a,.site-header.site-header nav summary{color:#D5E2DB!important}.site-header .btn-icon.btn-icon{background:rgb(255 255 255/.1)!important;color:#F6F2E9!important}.site-header .brand .wordmark{display:none}.site-header .brand .star svg{block-size:40px;inline-size:40px;display:block}
.tabbar .tab svg{color:var(--color-text-muted)!important}.tabbar .tab[aria-current] ,.tabbar .tab[aria-current] svg{color:var(--color-primary)!important}
body,main{background:var(--color-bg)!important}
.site-footer{margin-block-start:0!important}.site-footer .foot-title{color:var(--color-text)!important}.site-header nav a::before,.site-header nav summary::before,.site-header nav a .dot{background:rgb(255 255 255/.25)!important}.site-header .btn-icon{border-color:transparent!important}
@media(min-width:56rem){
.h-first{block-size:560px;align-content:center;justify-items:start;text-align:start;padding:0 max(24px,calc((100% - 1200px)/2));margin-block-end:48px}
.h-pic{inline-size:auto;block-size:100%;aspect-ratio:16/9;left:max(0px,calc((100% - 1440px)/2));-webkit-mask-image:linear-gradient(90deg,#000 62%,transparent);mask-image:linear-gradient(90deg,#000 62%,transparent)}
.h-words{justify-items:start;inline-size:464px}.h h1 .wordmark{block-size:112px;margin-inline-start:-8px}
.h-line{margin-block-start:16px;font-size:20px;line-height:32px}.h-cta{margin-block-start:32px}
.h-four{max-inline-size:1248px;margin-inline:auto!important}
.h-four{grid-template-columns:repeat(4,1fr);gap:24px;padding:0 24px 64px}.h-four a{block-size:184px;font-size:20px}.h-four img{inline-size:88px;block-size:88px}
}`;
const book = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6c-2-1.4-4.700-2-8-2v14c3.300 0 6 .6 8 2 2-1.400 4.700-2 8-2V4c-3.300 0-6 .6-8 2Zm0 0v14"/></svg>';
const play = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.200v13.600c0 .8.900 1.300 1.600.8l10-6.800c.6-.4.6-1.200 0-1.600l-10-6.800C8.900 3.900 8 4.400 8 5.200Z"/></svg>';
const find = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/></svg>';
const markup = (loc, name, src, ic) => { const w = W[loc]; return `<div class="h"><section class="h-first"><img class="h-pic" src="${src}" width="1600" height="900" alt=""><div class="h-words"><h1>${name}</h1><p class="h-line">${w.line}</p><div class="h-cta"><a class="b" href="/${loc}/quran">${book}<span>${w.read}</span></a><button class="b two" type="button">${play}<span>${w.hear}</span></button></div></div></section><ul class="h-four">${w.blocks.map(([h, i, t]) => `<li><a href="${h}"><img src="${ic(i)}" width="88" height="88" alt=""><span>${t}</span></a></li>`).join("")}</ul></div>`; };
const br = (s) => brotliCompressSync(Buffer.from(s), { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length;
const KB = (n) => +(n / 1024).toFixed(1);
const b = await chromium.launch({ args: ["--ignore-certificate-errors"] });
const phone = { ...devices["iPhone 15 Pro"], viewport: { width: 402, height: 700 }, deviceScaleFactor: 2 }, small = { ...phone, viewport: { width: 340, height: 640 } }, laptop = { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1.25 };
const seed = (t) => { const s = (k, v) => localStorage.setItem("kunuz:" + k, JSON.stringify(v)); if (t === "dark") s("v1:theme2", t); s("v1:tour", { off: true }); s("v2:install", { closed: Date.now() }); };
// ----- weight of today's page, cold: what comes by itself, and what comes when a person goes down the page
for (const where of process.env.WEIGH ? [base, "https://kunuzalmihrab.com"] : []) { const c = await b.newContext({ ...phone, deviceScaleFactor: 3, ignoreHTTPSErrors: true, serviceWorkers: "block", locale: "ar" }), p = await c.newPage(); await p.addInitScript(seed, "light"); const s = await c.newCDPSession(p); await s.send("Network.enable"); const m = new Map(), done = []; s.on("Network.responseReceived", (e) => m.set(e.requestId, [e.type, e.response.url])); s.on("Network.loadingFinished", (e) => { const x = m.get(e.requestId); if (x) done.push([...x, e.encodedDataLength]); });
  const sum = () => { const o = {}; let all = 0; for (const [t, , n] of done) { o[t] = (o[t] ?? 0) + n; all += n; } return { all: KB(all), files: done.length, ...Object.fromEntries(Object.entries(o).map(([k, v]) => [k, KB(v)])) }; };
  await p.goto(where + "/ar", { waitUntil: "networkidle" }).catch(() => {}); await p.waitForTimeout(1500); console.log("today opens", where, JSON.stringify(sum()));
  for (let i = 0; i < 14; i++) { await p.evaluate(() => scrollBy({ top: 520, behavior: "instant" })); await p.waitForTimeout(120); } await p.waitForTimeout(800); console.log("today scrolled", where, JSON.stringify(sum())); console.log(done.map(([t, u, n]) => `${t} ${KB(n)} ${u.replace(/^https:\/\/[^/]+/, "").slice(0, 70)}`).join("\n")); await c.close(); }
// ----- the new page's document, from today's with its middle changed
{ const html = readFileSync(`${D.a}/ar.html`, "utf8"); const a = html.indexOf("<main"), z = html.indexOf("</main>"); const mid = html.slice(html.indexOf(">", a) + 1, z); const name = /<svg[^>]*class="wordmark"[\s\S]*?<\/svg>/.exec(mid.slice(mid.indexOf("hero-inner")))?.[0] ?? ""; const now = markup("ar", name, "/hero-800.webp", (n) => `/icons/home/${n}.webp`);
  const next = html.slice(0, html.indexOf(">", a) + 1) + now + html.slice(z); console.log("document today", KB(br(html)), "raw", KB(html.length), "new", KB(br(next)), "raw", KB(next.length), "elements today", (html.match(/<[a-z]/g) ?? []).length, "new", (next.match(/<[a-z]/g) ?? []).length);
  const cs = [...html.matchAll(/href="(\/_astro\/[^"]+\.css)"/g)].map((m) => m[1]); for (const f of new Set(cs)) console.log("css", f, KB(br(readFileSync(D.a + f, "utf8")))); console.log("mock css", KB(br(css)));
  for (const n of ["hero-1600", "hero-800", "hero-400"]) if (existsSync(`lab/${n}.webp`)) console.log(n, KB(statSync(`lab/${n}.webp`).size)); for (const [, i] of W.ar.blocks) console.log("icon", i, KB(statSync(existsSync(`lab/icon-${i}.webp`) ? `lab/icon-${i}.webp` : `${D.a}/icons/s/${i}.webp`).size)); }
// ----- the pictures
const dress = async (p) => { const h = markup("ar", "NAME", hero, icon); await p.evaluate(([h, find]) => { const main = document.querySelector("main"); const name = main.querySelector(".hero-inner > .wordmark:not(.hero-mark *)").outerHTML, star = main.querySelector(".hero-mark").innerHTML; main.innerHTML = h.replace("NAME", name); const br = document.querySelector(".site-header .brand"); br.insertAdjacentHTML("afterbegin", `<span class="star">${star}</span>`); const acts = document.querySelector(".site-header .actions"); if (innerWidth < 900) { const s = acts.querySelector("[data-open-site-settings]").cloneNode(true); s.innerHTML = find; acts.prepend(s); } }, [h, find]); await p.addStyleTag({ content: css }); await p.evaluate(async () => { await Promise.all([...document.querySelectorAll("main img")].map((i) => i.decode().catch(() => {}))); await document.fonts.ready; }); await p.waitForTimeout(400); };
for (const [n, dev] of [["phone", phone], ["laptop", laptop], ["small", small]]) for (const t of n === "small" ? ["light"] : ["light", "dark"]) { const c = await b.newContext({ ...dev, ignoreHTTPSErrors: true, serviceWorkers: "block", locale: "ar" }), p = await c.newPage(); p.on("pageerror", (e) => console.log("ERR", String(e).slice(0, 200))); await p.addInitScript(seed, t); await p.goto(base + "/ar", { waitUntil: "load" }); await p.waitForTimeout(800); await dress(p); await p.screenshot({ path: `${out}/m-${n}-${t}-first.png` });
  console.log(n, t, JSON.stringify(await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h: document.documentElement.scrollHeight, cta: Math.round(document.querySelector(".h-cta").getBoundingClientRect().bottom), four: Math.round(document.querySelector(".h-four").getBoundingClientRect().top), bar: Math.round(document.querySelector(".tabbar").getBoundingClientRect().top) }))));
  await p.addStyleTag({ content: ".tabbar,.ib{display:none!important}" }); await p.screenshot({ path: `${out}/m-${n}-${t}-tall.png`, fullPage: true, clip: { x: 0, y: 0, width: dev.viewport.width, height: n === "laptop" ? 1000 : 1130 } }); await c.close(); }
// ----- the sheets for the owner
{ const c = await b.newContext({ viewport: { width: 2200, height: 1200 }, deviceScaleFactor: 1.25, ignoreHTTPSErrors: true }), p = await c.newPage(); await p.addInitScript(seed, "light"); await p.goto(`${base}/ar`, { waitUntil: "load" }); const png = (n) => b64(`${out}/${n}.png`, "image/png");
  const st = `<style>${css}body{margin:0;background:#e9ece9!important;font-family:"IBM Plex Sans Arabic",sans-serif;color:#14211c}#w{display:inline-block;padding:32px 32px 40px}.t{margin:0 0 20px;font-size:32px;line-height:40px;font-weight:600}.r{display:flex;gap:32px;align-items:flex-start}figure{margin:0}figcaption{font-size:24px;line-height:32px;font-weight:600;margin-block-end:12px}figure img{display:block;border-radius:24px;box-shadow:0 10px 30px -14px rgb(0 0 0/.45)}.col{display:grid;gap:32px}</style>`;
  const draw = async (n, html) => { await p.evaluate((h) => { document.body.innerHTML = h; }, st + `<div id="w" dir="rtl">${html}</div>`); await p.waitForTimeout(500); await p.locator("#w").screenshot({ path: `${out}/${n}.jpg`, type: "jpeg", quality: 87 }); };
  const fig = (t, n, w) => `<figure><figcaption>${t}</figcaption><img src="${png(n)}" width="${w}"></figure>`;
  await draw("sheet-phone", `<div class="r">${fig("أول شاشة", "m-phone-light-first", 402)}${fig("الصفحة لتحت", "m-phone-light-tall", 402)}${fig("أول شاشة، غامق", "m-phone-dark-first", 402)}${fig("الصفحة لتحت، غامق", "m-phone-dark-tall", 402)}</div>`);
  await draw("sheet-laptop", `<div class="col">${fig("لابتوب", "m-laptop-light-tall", 1100)}${fig("لابتوب، غامق", "m-laptop-dark-tall", 1100)}</div>`);
  const states = [["عادي", "", (k) => (k ? play + "<span>اسمع</span>" : book + "<span>اقرأ</span>")], ["له مكان محفوظ", "", (k) => (k ? play + "<small>كمّل: الضحى</small>" : book + "<small>كمّل: الكهف ٢٤</small>")], ["مضغوط", "press", (k) => (k ? play + "<span>اسمع</span>" : book + "<span>اقرأ</span>")], ["تحميل", "load", (k) => `<i class="sp"></i><small>${k ? "جارٍ التشغيل" : "جارٍ الفتح"}</small>`], ["خطأ", "err", (k) => `<small>${k ? "لم يعمل، أعد المحاولة" : "لم تُفتح، أعد المحاولة"}</small>`], ["فاضي (من غير نت)", "none", () => "<small>غير محفوظ على جهازك</small>"]];
  const table = (theme) => `<div data-x="${theme}" class="st h-first h-st ${theme}">${states.map(([n, cl, f]) => `<p>${n}</p><div class="b ${cl}">${f(0)}</div><div class="b two ${cl}">${f(1)}</div>`).join("")}</div>`;
  const vars = await p.evaluate(() => { const g = (t) => { if (t === "dark") document.documentElement.dataset.theme = "dark"; else document.documentElement.dataset.theme = "light"; const s = getComputedStyle(document.documentElement); return ["bg", "surface", "surface-alt", "text", "text-muted", "primary", "on-primary", "danger"].map((k) => `--color-${k}:${s.getPropertyValue("--color-" + k)}`).join(";"); }; const l = g("light"), d = g("dark"); document.documentElement.dataset.theme = "light"; return [l, d]; });
  await draw("sheet-states", `<style>.st{display:grid;grid-template-columns:200px 280px 280px;gap:16px 24px;align-items:center;padding:32px;border-radius:24px;block-size:auto!important;margin:0!important;text-align:start!important;justify-items:stretch!important}.st p{margin:0;font-size:20px;line-height:24px}.st.light{${vars[0]}}.st.dark{${vars[1]}}</style><div class="r">${table("light")}</div>`);
  const rows = [["البحث", "أيقونة فوق، جنب اللغة"], ["كمّل القراءة وكمّل الاستماع", "جوه زرار «اقرأ» وزرار «اسمع» نفسهم"], ["آية اليوم", "أول صفحة القرآن الكريم"], ["قائمة السور", "صفحة القرآن، بيفتحها زرار «اقرأ»"], ["كل الأقسام", "«المزيد» تحت، وآخر كل صفحة، زي دلوقتي"], ["السور الأكثر قراءة", "صفحة «استكشف»، وموجودة فيها دلوقتي"], ["مواضيع القرآن", "صفحتها، ومن «المزيد»"], ["سطر التثبيت", "«المزيد»، ولينكه في آخر الصفحة"]];
  await draw("sheet-map", `<style>.m{display:grid;grid-template-columns:auto auto;border-radius:24px;overflow:hidden;background:#fff}.m p{margin:0;padding:20px 32px;font-size:24px;line-height:32px;border-block-end:1px solid #D9E6DF}.m p:nth-child(odd){font-weight:600}.m p:nth-child(-n+2){background:#0F6B56;color:#fff;font-weight:600}</style><div class="m"><p>اللي في الرئيسية دلوقتي</p><p>هيروح فين</p>${rows.map(([a, b]) => `<p>${a}</p><p>${b}</p>`).join("")}</div>`);
  await c.close(); }
await b.close();
