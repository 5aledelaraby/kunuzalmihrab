import { expect, test } from "@playwright/test";

/** Without a mouse or a finger: sheets take the focus and give it back, and the arrows move between choices. */
test.describe("keyboard", () => {
  test("the settings sheet takes the focus, keeps Tab inside, and gives the focus back", async ({ page }) => {
    await page.goto("/ar/install");
    const gear = page.locator("header [data-open-site-settings]");
    const sheet = page.locator("[data-site-settings] [role=dialog]");
    await gear.focus();
    await page.keyboard.press("Enter");
    await expect(sheet).toBeFocused();

    // Once round the sheet, forwards, never leaves it.
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      expect(await sheet.evaluate((s) => s.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(gear).toBeFocused();
  });

  test("the arrows pick a text size, following the page's direction", async ({ page }) => {
    for (const [path, forward] of [
      ["/ar/install", "ArrowLeft"],
      ["/en/install", "ArrowRight"],
    ] as const) {
      await page.goto(path);
      await page.locator("header [data-open-site-settings]").click();
      const size = (v: string) => page.locator(`[data-site-size=${v}]`);
      await size("sm").focus();
      await page.keyboard.press(forward);
      await expect(size("md")).toBeFocused();
      await expect(size("md")).toHaveAttribute("aria-checked", "true");
      await page.keyboard.press("End");
      await expect(size("lg")).toHaveAttribute("aria-checked", "true");
      await size("md").click();
    }
  });

  test("the tabs of the 99 names answer the arrows", async ({ page }) => {
    await page.goto("/ar/asmaa");
    await page.locator("[role=tab][data-tab=all]").focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator("[role=tab][data-tab=learning]")).toHaveAttribute("aria-selected", "true");
  });
});

test("the ayah's share sheet speaks the page's language, keeps the focus and copies a link that opens", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => void ((window as unknown as { copied: string }).copied = text),
      },
    });
  });
  await page.goto("/fr/quran/112");
  await page.locator("#v112-2 details.ab-more > summary").click();
  await page.locator("#v112-2 [data-ayah-image]").click();
  const sheet = page.locator(".sc-sheet");
  await expect(sheet).toBeVisible();
  await expect(sheet.locator(".sc-share")).toBeFocused();
  await expect(sheet.locator(".sc-text")).toHaveText("Copier le texte");
  await expect(sheet.locator(".sc-video")).toHaveAttribute("href", "/fr/media?s=112&a=2");
  await sheet.locator(".sc-text").click();
  const copied = await page.evaluate(() => (window as unknown as { copied: string }).copied);
  const link = new URL(copied.trim().split("\n").at(-1)!);
  expect(link.pathname + link.hash).toBe("/fr/quran/112#v112-2");
  // Tab goes round inside the sheet, and Escape still closes it after other keys.
  for (let i = 0; i < 8; i++) await page.keyboard.press("Tab");
  expect(await sheet.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
});
