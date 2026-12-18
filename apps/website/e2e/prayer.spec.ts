/** Prayer times and qibla (pages/[locale]/prayer.astro), with the approximate place faked. */
import { expect, test } from "@playwright/test";

test.describe("prayer times", () => {
  test("shows today's times, the next prayer and the qibla for the approximate city", async ({ page }) => {
    await page.route("**/geo", (r) =>
      r.fulfill({
        json: { lat: 30.0444, lon: 31.2357, city: "Cairo", country: "EG", timezone: "Africa/Cairo" },
      }),
    );
    await page.goto("/ar/prayer");
    await expect(page.locator("[data-place]")).toContainText("Cairo");
    await expect(page.locator('[data-time="fajr"]')).not.toHaveText("–");
    await expect(page.locator("[data-next-card]")).toBeVisible();
    await expect(page.locator("[data-method]")).toHaveValue("Egyptian");
    // Cairo's qibla is about 136° from north.
    await expect(page.locator("[data-qibla-deg]")).toHaveText(/١٣[٥٦]°/);
  });

  test("the calculation method is kept", async ({ page }) => {
    await page.route("**/geo", (r) =>
      r.fulfill({ json: { lat: 21.42, lon: 39.83, city: "Makkah", country: "SA" } }),
    );
    await page.goto("/en/prayer");
    await expect(page.locator("[data-method]")).toHaveValue("UmmAlQura");
    await page.locator("details.pr-settings > summary").click();
    await page.locator("[data-method]").selectOption("MuslimWorldLeague");
    await page.reload();
    await expect(page.locator("[data-method]")).toHaveValue("MuslimWorldLeague");
  });
});
