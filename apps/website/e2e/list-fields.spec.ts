/** The long pick-lists of the forms: a press opens the list, a few letters or a number find the entry. */
import { expect, test, type Page } from "@playwright/test";

const field = (page: Page, select: string) => page.locator(`${select} + .list-pick`);

test("a surah is found by a part of its name, and its ayahs follow", async ({ page }) => {
  await page.goto("/ar/hifz");
  const surah = field(page, "[data-surah]");
  await surah.locator("summary").click();
  const sheet = surah.getByRole("dialog", { name: "السورة" });
  await sheet.getByRole("searchbox").fill("كهف");
  await expect(sheet.locator("[role=option]:visible")).toHaveCount(1);
  await sheet.locator("[role=option]:visible").click();
  await expect(sheet).toBeHidden();
  await expect(surah.locator("summary")).toContainText("الكهف");
  await expect(page.locator("[data-surah]")).toHaveValue("18");

  // The last ayah of the surah is among the numbers of «to», and a number finds it.
  const to = field(page, "[data-to]");
  await to.locator("summary").click();
  await to.getByRole("searchbox").fill("110");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-to]")).toHaveValue("110");
  await expect(to.locator("summary")).toContainText("١١٠");
});

test("Back closes the list and stays on the page", async ({ page }) => {
  await page.goto("/ar/media");
  const surah = field(page, "[data-surah]");
  await surah.locator("summary").click();
  await expect(surah.getByRole("dialog")).toBeVisible();
  await page.goBack({ waitUntil: "commit" });
  await expect(surah.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL(/\/ar\/media$/);
});

test("the subject of the books, the riwayah and the month are chosen the same way", async ({ page }) => {
  for (const [path, select, typed, name] of [
    ["books/search", "[name=in]", "عقيده", "العقيدة"],
    ["reciters", "#rw", "ورش", "ورش"],
    ["hijri", "[data-month]", "رمضان", "رمضان"],
    ["tajweed/check", "[data-surah]", "36", "يس"],
  ] as const) {
    await page.goto(`/ar/${path}`);
    const box = field(page, select);
    await box.locator("summary").click();
    await box.getByRole("searchbox").fill(typed);
    await box.locator("[role=option]:visible").first().click();
    await expect(box.locator("summary")).toContainText(name);
  }
});

test("choosing in the list tells the page: the Hijri date is converted", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T10:00:00Z"));
  await page.goto("/ar/hijri");
  await field(page, "[data-month]").locator("summary").click();
  await field(page, "[data-month]").getByRole("searchbox").fill("رمضان");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-out-greg]")).toContainText("فبراير ٢٠٢٧");
});
