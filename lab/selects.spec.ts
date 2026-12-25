import { test } from "@playwright/test";
import { appendFileSync } from "node:fs";
const OUT = process.env.OUT!;
const L: [string, string, string, string?][] = [
  ["/ar/hifz","[data-surah]","كهف"],["/ar/hifz","[data-to]",""],["/ar/media","[data-surah]","36"],["/ar/media","[data-from]",""],["/ar/reciters","#rw","ورش"],
  ["/ar/hijri","[data-month]",""],["/ar/hijri","[data-day]",""],["/ar/prayer","[data-method]","","pr"],["/ar/books/search","[name=in]","فقه"],
  ["/ar/tajweed/check","[data-surah]",""],["/ar/tajweed/practice","[data-pick]",""],["/ar/games/complete-ayah","[data-scope]","يس"],["/en/hifz","[data-surah]","kahf"],["/zh/hijri","[data-month]",""]];
for (const [p, sel, typed, pr] of L) test(`@pick ${p} ${sel}`, async ({ page }, info) => {
  const name = `${info.project.name}${p.replace(/\W+/g, "_")}${sel.replace(/\W+/g, "_")}`;
  await page.goto(p); await page.waitForTimeout(700);
  if (pr) await page.locator(".pr-settings > summary").click();
  const box = page.locator(`${sel} + .list-pick`).first();
  await box.scrollIntoViewIfNeeded(); await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/${name}-1.jpg`, type: "jpeg", quality: 50 });
  await box.locator("summary").click(); await page.waitForTimeout(500);
  if (typed) await box.locator("input").fill(typed);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/${name}-2.jpg`, type: "jpeg", quality: 50 });
  const b = await box.locator(".list-sheet").boundingBox(); const v = page.viewportSize()!;
  if (!b || b.x < 0 || b.x + b.width > v.width + 1) appendFileSync(`${OUT}/notes.txt`, `${name} ${JSON.stringify(b)}\n`);
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (over > 1) appendFileSync(`${OUT}/notes.txt`, `${name} overflow ${over}\n`);
});
