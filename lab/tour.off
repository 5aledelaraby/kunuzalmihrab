import { test } from "@playwright/test";
import { appendFileSync } from "node:fs";
const OUT = process.env.OUT!;
test.use({ storageState: { cookies: [], origins: [] } });
const pages = ["","/quran","/quran/juz","/quran/fahras","/quran/36","/quran/page/50","/reciters","/reciters/riwayah/1","/reciters/7","/radio","/khatma","/topics","/topics/patience","/stories","/duas","/media","/hifz","/tajweed","/tajweed/practice","/tajweed/check","/games","/games/complete-ayah","/hadith","/hadith/bukhari","/asmaa","/adhkar","/qibla","/prayer","/hijri","/books","/books/search","/books/authors","/bookmarks","/library","/search","/explore","/encyclopedia","/encyclopedia/tafsir","/guides"];
const more = [["/hifz","ur"],["/quran/36","fr"],["/media","ru"],["/prayer","th"],["/khatma","vi"],["","zh"],["/adhkar","bn"],["/search","sw"]];
async function walk(page: any, info: any, lang: string, p: string) {
  const errs: string[] = []; page.on("pageerror", (e: Error) => errs.push(e.message));
  await page.goto(`/${lang}${p}`);
  const name = `${info.project.name}-${lang}${p.replace(/\W+/g, "_") || "_home"}`;
  const note = (s: string) => appendFileSync(`${OUT}/notes.txt`, `${name}: ${s}\n`);
  const missing = await page.evaluate(() => { const d = JSON.parse(document.querySelector("[data-tour]")?.textContent || "{}"); return (d.tours || []).filter((t: any) => !t.after).flatMap((t: any) => t.steps.filter((s: any) => ![...document.querySelectorAll(s.on)].some((e: any) => e.getClientRects().length)).map((s: any) => `${t.id} ${s.on}`)); });
  if (missing.length) note("no target: " + missing.join(" | "));
  try { await page.locator(".tour").waitFor({ timeout: 6000 }); } catch { note("NO TOUR"); await page.screenshot({ path: `${OUT}/${name}-0.jpg`, type: "jpeg", quality: 45 }); return; }
  for (let i = 1; i < 12; i++) {
    await page.waitForTimeout(750);
    const o = await page.evaluate(() => { const b = document.querySelector(".tour-bubble")!.getBoundingClientRect(), r = document.querySelector(".tour-ring")!.getBoundingClientRect(); return { over: Math.max(0, Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top)), t: r.top, b: r.bottom, h: innerHeight, out: b.top < 0 || b.bottom > innerHeight }; });
    if (o.over > 14 || o.out || o.t < 0 || o.b > o.h) note(`step ${i} ${JSON.stringify(o)}`);
    await page.screenshot({ path: `${OUT}/${name}-${i}.jpg`, type: "jpeg", quality: 45 });
    await page.mouse.click(5, 330);
    if (!(await page.locator(".tour").count())) break;
  }
  if (errs.length) note("error " + errs.join(" | "));
}
for (const p of pages) test(`${["","/hifz","/quran/36","/media","/prayer"].includes(p) ? "@pick " : ""}/ar${p}`, async ({ page }, info) => { test.setTimeout(60000); await walk(page, info, "ar", p); });
for (const [p, l] of more) test(`/${l}${p}`, async ({ page }, info) => { test.setTimeout(60000); await walk(page, info, l!, p!); });
test("/ar/hifz recite", async ({ page }, info) => {
  await page.addInitScript(() => localStorage.setItem("kunuz:v1:tour", JSON.stringify({ seen: ["hifz"] })));
  await page.goto("/ar/hifz"); await page.waitForTimeout(800); await page.click('[data-tab="test"]');
  for (let i = 1; i < 5; i++) { await page.waitForTimeout(1700); await page.screenshot({ path: `${OUT}/${info.project.name}-recite-${i}.jpg`, type: "jpeg", quality: 45 }); await page.mouse.click(5, 330); }
});
test("@pick again", async ({ page }, info) => {
  await page.addInitScript(() => localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true })));
  await page.goto("/ar/quran/36"); await page.waitForTimeout(800); await page.locator("[data-open-settings]:visible").first().click(); await page.waitForTimeout(500);
  await page.locator("[data-tour-again]:visible").scrollIntoViewIfNeeded(); await page.screenshot({ path: `${OUT}/${info.project.name}-again-1.jpg`, type: "jpeg", quality: 45 });
  await page.locator("[data-tour-again]:visible").click(); await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}/${info.project.name}-again-2.jpg`, type: "jpeg", quality: 45 });
});
