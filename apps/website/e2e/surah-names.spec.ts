import { expect, test } from "@playwright/test";

// The owner's word, 2026-12-26: these four names are written this way everywhere on the site.
const NAMES = [
  [14, "إبراهيم", "ابراهيم"],
  [76, "الإنسان", "الانسان"],
  [82, "الانفطار", "الإنفطار"],
  [84, "الانشقاق", "الإنشقاق"],
] as const;

test("four surah names are spelled correctly, and the old spelling still finds them", async ({ page }) => {
  await page.goto("/ar/quran");
  for (const [n, name, old] of NAMES) {
    for (const typed of [old, name]) {
      await page.locator("#surah-filter").fill(typed);
      const found = page.locator(`#surah-list > li[data-n="${n}"]`);
      await expect(found).toBeVisible();
      await expect(found).toContainText(name);
    }
  }
  for (const [n, name, old] of NAMES) {
    await page.goto(`/ar/quran/${n}`);
    await expect(page.locator("h1")).toContainText(name);
    await expect(page).toHaveTitle(new RegExp(name));
    expect(await page.title()).not.toContain(old);
  }
});

test("every surah has its own share card, and its page points to it", async ({ page, request }) => {
  for (let n = 1; n <= 114; n++) {
    const answer = await request.get(`/og/surah-${n}.jpg`);
    expect(answer.status(), `surah ${n}`).toBe(200);
    expect(answer.headers()["content-type"]).toContain("image/jpeg");
    const size = (await answer.body()).length;
    expect(size, `surah ${n}`).toBeGreaterThan(30_000);
    expect(size, `surah ${n}`).toBeLessThan(120_000);
  }
  for (const path of ["/ar/quran/14", "/ar/quran/14/7"]) {
    await page.goto(path);
    const image = page.locator('meta[property="og:image"]');
    await expect(image).toHaveAttribute("content", /\/og\/surah-14\.jpg$/);
  }
});
