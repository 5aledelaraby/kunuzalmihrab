/** The hadith collections (pages/[locale]/hadith/[collection]). */
import { expect, test } from "@playwright/test";

test.describe("hadith collections", () => {
  test("Bukhari: books, go to a number, filter by a word", async ({ page }) => {
    await page.goto("/ar/hadith/bukhari");
    await expect(page.locator("h1")).toHaveText("صحيح البخاري");
    await expect(page.locator(".hc-book")).toHaveCount(97);
    await expect(page.locator(".hc-book").first()).toContainText("كتاب بدء الوحي");
    await page.locator("[data-hc-go] input").fill("8");
    await page.locator("[data-hc-go] button").click();
    await expect(page).toHaveURL(/\/ar\/hadith\/bukhari\/2#h8$/);
    await expect(page.locator("h1")).toHaveText("كتاب الإيمان");
    await page.locator("[data-hl-filter]").fill("بني الإسلام");
    await expect(page.locator(".hl-item:visible")).not.toHaveCount(0);
    await expect(page.locator(".hl-item:visible").first()).toContainText("بُنِيَ الإِسْلاَمُ");
  });

  test("Nawawi's Forty is one page; the hadith page links the collections", async ({ page }) => {
    await page.goto("/ar/hadith/nawawi");
    await expect(page.locator(".hl-item")).toHaveCount(42);
    await page.goto("/ar/hadith");
    await expect(page.locator(".hb-col")).toHaveCount(10);
  });

  test("a surah page quotes the hadith about it and links to its place", async ({ page }) => {
    await page.goto("/ar/quran/112");
    const quoted = page.locator(".quoted-hadith");
    await expect(quoted.locator("h2")).toHaveText("ما فضل سورة الإخلاص؟");
    await expect(quoted.locator("figure")).toHaveCount(3);
    await quoted.locator("figcaption a").first().click();
    await expect(page).toHaveURL(/\/ar\/hadith\/bukhari\/66#h5013$/);
    await expect(page.locator("#h5013")).toBeVisible();
  });
});
