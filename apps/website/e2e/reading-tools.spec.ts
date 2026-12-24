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

test("closing a panel, by its button or by Back, leaves the page as it was", async ({ page }) => {
  await page.goto("/ar/contact");
  const words = page.locator("textarea");
  await words.fill("كلام لم يُرسل بعد");
  const sheet = page.locator("[data-site-settings] [role=dialog]");
  for (const close of [
    () => page.keyboard.press("Escape"),
    () => page.goBack({ waitUntil: "commit" }),
    () => sheet.locator(".sheet-close").click(),
  ]) {
    await page.locator("header [data-open-site-settings]").click();
    await expect(sheet).toBeVisible();
    await close();
    await expect(sheet).toBeHidden();
    // Long enough for a page to be fetched and put in, if one were asked for.
    await page.waitForTimeout(700);
    await expect(words).toHaveValue("كلام لم يُرسل بعد");
    await expect(page).toHaveURL(/\/ar\/contact$/);
  }
});

test("the ayah menu opens where the whole of it can be seen and tapped", async ({ page }) => {
  await page.goto("/ar/quran/112");
  const dots = page.locator("#v112-3 details.ab-more > summary");
  const menu = page.locator("#v112-3 .ab-menu");
  for (const height of [844, 560]) {
    await page.setViewportSize({ width: 390, height });
    // The «⋯» button just above the tab bar.
    await dots.evaluate((el) =>
      window.scrollBy(0, el.getBoundingClientRect().bottom - (window.innerHeight - 90)),
    );
    await dots.click();
    await expect
      .poll(async () =>
        menu.evaluate((el) => {
          const box = el.getBoundingClientRect();
          const tabs = document.querySelector(".tabbar")!.getBoundingClientRect();
          const bar = document.querySelector("[data-reader-bar]")!.getBoundingClientRect();
          return box.height > 200 && box.top >= bar.bottom && box.bottom <= tabs.top;
        }),
      )
      .toBe(true);
    await menu.getByRole("link").last().click({ trial: true });
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(dots).toBeFocused();
  }
});
