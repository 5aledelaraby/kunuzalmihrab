// 1) does the home page's section of pictures arrive while a person scrolls? 2) pictures of ideas, drawn on the page itself, not in the site's code.
import { chromium, webkit, devices } from "playwright";
import { versions } from "./lib.mjs";
const out = process.argv[2], WK = process.env.ENGINE === "webkit";
const b = WK ? await webkit.launch() : await chromium.launch({ args: ["--ignore-certificate-errors"] });
const dev = { ...devices[WK ? "iPhone 15 Pro" : "Pixel 7"], ignoreHTTPSErrors: true, serviceWorkers: "block", locale: "ar", deviceScaleFactor: 2 };
const open = async (url, theme, closed = true) => {
  const c = await b.newContext(dev), p = await c.newPage();
  p.on("pageerror", (e) => console.log("ERR", url, String(e).slice(0, 200)));
  await p.addInitScript(([t, closed]) => { if (t) localStorage.setItem("kunuz:v1:theme2", JSON.stringify(t)); localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true })); }, [theme, closed]);
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(1200);
  return [c, p];
};
for (const [v, base] of versions()) {
  for (const [step, wait] of [[150, 120], [600, 60]]) {
    const [c, p] = await open(base + "/ar");
    const rows = [];
    let shot = false;
    for (let y = 0; y < 2600; y += step) {
      await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(wait);
      const r = await p.evaluate(() => { const l = document.querySelector(".tiles > li"); return [Math.round(scrollY), document.documentElement.dataset.tiles, Math.round(document.querySelector("[data-tiles-root]").getBoundingClientRect().top), getComputedStyle(l).opacity, Math.round(l.getBoundingClientRect().top)]; });
      rows.push(r.join("/"));
      if (!shot && r[2] < 100) { shot = true; await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/${v}-tiles-${step}.jpg`, type: "jpeg", quality: 70 }); }
    }
    await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(1500);
    console.log(v, step, rows.join(" "), "| end", await p.evaluate(() => [document.documentElement.dataset.tiles, ...[...document.querySelectorAll(".tiles > li")].slice(0, 4).map((l) => getComputedStyle(l).opacity)].join(",")));
    await p.screenshot({ path: `${out}/${v}-full-${step}.jpg`, type: "jpeg", quality: 60, fullPage: true, clip: { x: 0, y: 0, width: 390, height: 3400 } });
    await c.close();
  }
}
const [v, base] = versions().at(-1);
const shot = (p, n) => p.screenshot({ path: `${out}/idea-${n}.jpg`, type: "jpeg", quality: 85 });
for (const theme of [null, "dark"]) {
  const t = theme ?? "light";
  { const [c, p] = await open(base + "/ar", theme); await shot(p, `1-before-${t}`);
    await p.evaluate(() => { const h = document.querySelector(".hero"), i = h.previousElementSibling, d = document.querySelector("[data-daily]"), n = document.querySelector("[data-tiles-root]"); console.log(i?.className); n.before(d); d.style.marginBlock = "1rem"; n.after(i); });
    await p.waitForTimeout(600); await shot(p, `1-after-${t}`); await c.close(); }
  for (const [n, path] of [["2", "/ar/stories/adam"]]) { const [c, p] = await open(base + path, theme); await shot(p, `${n}-before-${t}`);
    await p.addStyleTag({ content: "main h1{font-family:'IBM Plex Sans Arabic',sans-serif!important;font-size:1.75rem!important;font-weight:700!important;line-height:1.45!important;margin-block-end:.75rem!important}" }); await p.waitForTimeout(400); await shot(p, `${n}-after-${t}`); await c.close(); }
  { const [c, p] = await open(base + "/ar/quran/2", theme); await p.evaluate(() => scrollTo(0, 3000)); await p.waitForTimeout(600); await shot(p, `3-before-${t}`);
    await p.evaluate(() => { const x = document.createElement("div"); x.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>'; x.style.cssText = "position:fixed;inset-inline-end:1rem;bottom:5.5rem;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;background:var(--color-primary);color:var(--color-on-primary,#fff);box-shadow:0 8px 20px -8px rgb(0 0 0/.5);z-index:60"; document.body.append(x); });
    await p.waitForTimeout(300); await shot(p, `3-after-${t}`); await c.close(); }
}
await b.close();
