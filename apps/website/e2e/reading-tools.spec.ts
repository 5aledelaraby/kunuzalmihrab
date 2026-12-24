import { expect, test } from "@playwright/test";

test("sharing the surah twice keeps the button's icon and says the link was copied", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => undefined } });
  });
  await page.goto("/ar/quran/112");
  const share = page.locator("[data-share-surah]");
  await share.click();
  await expect(share.locator("[role=status]")).toBeVisible();
  await share.click();
  await expect(share.locator("[role=status]")).toHaveCount(0);
  await expect(share.locator("svg *").first()).toBeAttached();
  await expect(share).toHaveAttribute("title", "مشاركة السورة");
});

test("the verse of the day stays in the reader's language", async ({ page }) => {
  await page.route("**/qf/verses/by_key/**", (r) =>
    r.fulfill({
      json: { verse: { translations: [{ text: "Le sens en français.<sup foot_note=1>1</sup>" }] } },
    }),
  );
  await page.goto("/fr");
  await expect(page.locator("[data-daily-tafsir]")).toHaveText("Le sens en français.");
  await expect(page.locator("[data-daily-ref]")).toHaveAttribute("href", /^\/fr\/quran\/\d+#v\d+-\d+$/);
});

test("the video maker opens on the ayah in the address, and on a real one when that does not exist", async ({
  page,
}) => {
  await page.goto("/ar/media?s=112&a=2");
  await expect(page.locator("select[data-surah]")).toHaveValue("112");
  await expect(page.locator("[data-from]")).toHaveValue("2");
  await expect(page.locator("[data-to]")).toHaveValue("2");
  await page.goto("/ar/media?s=999&a=999");
  await expect(page.locator("select[data-surah]")).toHaveValue("1");
  await expect(page.locator("[data-from]")).toHaveValue("1");
});
