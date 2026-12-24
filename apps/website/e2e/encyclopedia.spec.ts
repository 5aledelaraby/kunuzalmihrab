import { expect, test } from "@playwright/test";

test("a topic is found by typing and leads to its chapter in a book", async ({ page }) => {
  await page.goto("/ar/encyclopedia");
  await page.locator("[data-en-find]").fill("زكاة الفطر");
  const left = page.locator("[data-en-topic]:visible a");
  await expect(left).toHaveCount(1);
  await left.click();
  await expect(page).toHaveURL(/\/ar\/encyclopedia\/fitr$/);
  await expect(page.locator("h1")).toHaveText("زكاة الفطر");
  await page.locator('.en-list a[href*="/books/"]').first().click();
  await expect(page).toHaveURL(/\/ar\/books\/[a-z0-9-]+#\d+/);
  await expect(page.locator("[data-text] [data-b]").first()).toBeVisible();
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("زكاة الفطر");
});

test("the front page comes back whole when the search is cleared", async ({ page }) => {
  await page.goto("/ar/encyclopedia");
  const all = await page.locator("[data-en-topic]:visible").count();
  expect(all).toBeGreaterThan(150);
  const input = page.locator("[data-en-find]");
  await input.fill("الصبر");
  await expect(page.locator("[data-en-rest]").first()).toBeHidden();
  await input.fill("");
  await expect(page.locator("[data-en-topic]:visible")).toHaveCount(all);
  await expect(page.locator("[data-en-rest]").first()).toBeVisible();
});

test("a surah opens in a book of tafsir", async ({ page }) => {
  await page.goto("/ar/encyclopedia/tafsir");
  await page.locator("[data-en-find]").fill("الكهف");
  const surah = page.locator("details[data-en-topic]:visible");
  await expect(surah).toHaveCount(1);
  await surah.locator("summary").click();
  await surah.getByRole("link", { name: "ابن كثير" }).click();
  await expect(page).toHaveURL(/tafsir-ibn-kathir#\d+/);
  await expect(page.locator("[data-chapter]")).toContainText("الكهف");
});
