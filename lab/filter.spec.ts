import { test } from "@playwright/test";
const OUT = process.env.OUT!;
for (const [p, w] of [["/ar/topics","صبر"],["/ar/hadith/bukhari","صلا"],["/ar/books/authors","النووي"],["/ar/books/subject/hadith",""],["/ar/quran/fahras",""],["/ar/quran/juz",""],["/ar/prayer","اسكندر"],["/ar/asmaa",""],["/ar/stories",""],["/ar/duas",""],["/ar/adhkar",""],["/ar/reciters/riwayah/1",""],["/ur/topics",""]] as const)
  test(`@pick ${p}`, async ({ page }, info) => {
    await page.goto(p); await page.waitForTimeout(700);
    const i = page.locator("[data-list-filter] input").first();
    if (w) await i.fill(w);
    await i.scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/${info.project.name}-f${p.replace(/\W+/g, "_")}.jpg`, type: "jpeg", quality: 60 });
  });
