import { expect, test } from "@playwright/test";

/** The search box over the long lists: what stays, what goes with it, and the way back. */
for (const [path, typed, expected, list] of [
  ["/ar/topics", "صبر", "الصبر", ".t-grid > li"],
  ["/ar/hadith/bukhari", "٨", "كتاب الصلاة", ".hc-books > li"],
  ["/ar/books/authors", "النووي", "رياض الصالحين", ".bk-authors > article"],
  ["/ar/books/subject/hadith", "الدارمي", "سنن الدارمي", ".bk-rows > *"],
  ["/ar/quran/fahras", "الكهف", "الكهف", ".fx tbody > tr"],
  ["/ar/quran/juz", "يس", "الجزء ٢٢", ".juz-list > li"],
  ["/ar/prayer", "اسكندريه", "الإسكندرية", ".pr-cities li"],
  ["/en/stories", "joseph", "Joseph", ".story-list > li"],
  ["/fr/asmaa", "rahman", "Ar-Rahman", ".nm-list > li"],
] as const)
  test(`${path}: typing leaves what matches`, async ({ page }) => {
    await page.goto(path);
    const box = page.locator("[data-list-filter]").first();
    const input = box.getByRole("searchbox");
    const entries = page.locator(list);
    const all = await entries.count();
    await input.fill(typed);
    await expect(entries.filter({ visible: true }).filter({ hasText: expected }).first()).toBeVisible();
    expect(await entries.filter({ visible: true }).count()).toBeLessThan(Math.min(all, 12));
    await input.fill("ققق");
    await expect(entries.filter({ visible: true })).toHaveCount(0);
    await expect(box.getByRole("status")).not.toBeEmpty();
    await input.fill("");
    await expect(entries.filter({ visible: true })).toHaveCount(all);
    await expect(box.getByRole("status")).toBeEmpty();
  });

test("Enter opens the only entry left", async ({ page }) => {
  await page.goto("/ar/hadith/bukhari");
  const input = page.locator("[data-list-filter]").getByRole("searchbox");
  await input.fill("بدء الوحي");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/ar\/hadith\/bukhari\/1$/);
});

test("the names' tabs and their search work together", async ({ page }) => {
  await page.goto("/ar/asmaa");
  const rows = page.locator(".nm-list > li");
  await rows.first().getByRole("button").click();
  await page.locator('[data-tab="learned"]').click();
  await expect(rows.filter({ visible: true })).toHaveCount(1);
  await page.locator("[data-list-filter]").getByRole("searchbox").fill("الرحمن");
  await expect(rows.filter({ visible: true })).toHaveCount(0);
  await page.locator('[data-tab="all"]').click();
  await expect(rows.filter({ visible: true })).toHaveCount(1);
});
