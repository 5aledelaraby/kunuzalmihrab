import { test } from "@playwright/test";
import { stubAudio } from "./helpers";
const g: Record<string, string> = {
  none: "", wrap: "text-wrap", place: "::placeholder", links: "text-underline-offset: 0?\\.35em|text-decoration-color: color-mix", shadow: "^main \\.card|main \\.btn-primary|main :is\\(a, ?button\\)\\.card|theme=.?dark.?\\] main \\.card", type: "^main, ?\\.site-footer|dir=.?rtl.?\\] main|^main \\.lead|main h2:where|surah-head h1|\\.adhkar", crumbs: "breadcrumbs", bar: "side-bar", input: "^main \\.input|main input\\[|accent-color",
};
g.all = Object.values(g).filter(Boolean).join("|");
for (const [name, rx] of Object.entries(g))
  test(`which ${name}`, async ({ page }) => {
    await stubAudio(page);
    await page.goto("/ar/quran/1");
    const gone = rx ? await page.evaluate((rx) => { const R = new RegExp(rx); let n = 0; const walk = (o: any) => { for (let i = o.cssRules.length - 1; i >= 0; i--) { const r = o.cssRules[i]; if (r.cssRules?.length && !r.selectorText) walk(r); else if (R.test(r.cssText)) { o.deleteRule(i); n++; } } }; for (const s of document.styleSheets as any) try { walk(s); } catch {} return n; }, rx) : 0;
    await page.waitForTimeout(500);
    await page.evaluate(() => { const w = window as any; w.L = []; const t0 = performance.now(); const o = new MutationObserver(() => w.L.push([Math.round(performance.now() - t0), document.querySelector(".player")?.getAttribute("data-status"), document.querySelector("[data-testid=player-title]")?.textContent].join(" "))); o.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-status"], characterData: true }); w.F = 0; let l = t0; const f = () => { const n = performance.now(); w.F = Math.max(w.F, n - l); l = n; requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const t = Date.now(), T: number[] = [];
    await page.locator("[data-play-surah]").click({ timeout: 8000 }).catch(() => {}); T.push(Date.now() - t);
    await page.waitForSelector('.player[data-status="playing"]', { timeout: 8000 }).catch(() => {}); T.push(Date.now() - t);
    await page.locator("[data-recitation-picker] > summary").click({ timeout: 8000 }).catch(() => {}); T.push(Date.now() - t);
    console.log("WHICH", name, "gone", gone, "click/playing/picker", T.join("/"), "maxframe", await page.evaluate(() => Math.round((window as any).F)), JSON.stringify([...new Set(await page.evaluate(() => (window as any).L))].slice(0, 6)));
  });
