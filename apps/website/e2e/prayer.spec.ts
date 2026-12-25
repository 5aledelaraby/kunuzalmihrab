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
  test("a precise place saved with an unknown method still shows the times", async ({ page }) => {
    await page.route("**/geo", (r) =>
      r.fulfill({ json: { lat: null, lon: null, city: null, country: "VN" } }),
    );
    await page.addInitScript(() =>
      localStorage.setItem(
        "kunuz:v1:prayer",
        JSON.stringify({ lat: "21.03", lon: 105.85, label: "here", precise: true, method: "Unknown" }),
      ),
    );
    await page.goto("/ar/prayer");
    await expect(page.locator('[data-time="fajr"]')).toHaveText(/[٠-٩]/);
    await expect(page.locator("[data-method]")).toHaveValue("MuslimWorldLeague");
  });

  test("a city's page shows today's times there, its year and its Ramadan", async ({ page }) => {
    await page.goto("/ar/prayer/dabaa");
    await expect(page.locator('[data-time="fajr"]')).toHaveText(/[٠-٩]+:[٠-٩]+/);
    await expect(page.locator("[data-next]")).toBeVisible();
    await expect(page.locator("#ramadan ~ .rt-scroll tbody tr")).toHaveCount(30);
    await page.goto("/ar/prayer/ramadan");
    await expect(page.locator('a[href="/ar/prayer/dabaa#ramadan"]')).toBeVisible();
  });

  test("a Saudi city keeps the clock of Riyadh and the Umm al-Qura calendar", async ({ page }) => {
    await page.goto("/ar/prayer/makkah");
    await expect(page.locator("[data-city-prayer]")).toHaveAttribute("data-zone", "Asia/Riyadh");
    await expect(page.locator('[data-time="isha"]')).toHaveText(/[٠-٩]+:[٠-٩]+/);
    await expect(page.getByText("تقويم أم القرى: الفجر")).toBeVisible();
    await page.goto("/ar/prayer/ramadan-saudi");
    await expect(page.locator('a[href="/ar/prayer/jeddah#ramadan"]')).toBeVisible();
  });

  test("the qibla page lists the angle of the language's own cities", async ({ page }) => {
    await page.goto("/id/qibla");
    // Jakarta's qibla is about 295° from north.
    await expect(page.locator(".qibla-guide tbody tr").first()).toContainText("295°");
  });

  test("the Hijri page shows today's date and converts both ways", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-25T10:00:00Z"));
    await page.goto("/ar/hijri");
    await expect(page.locator("[data-today-hijri]")).toHaveText("١٦ رجب ١٤٤٨ هـ");
    await expect(page.locator('[data-event="ramadan"]')).toContainText("٨ فبراير ٢٠٢٧");
    await expect(page.locator('[data-event="ramadan"] [data-event-left]')).toContainText("٤٥");
    await page.locator("[data-greg]").fill("2027-02-08");
    await expect(page.locator("[data-out-hijri]")).toHaveText("١ رمضان ١٤٤٨ هـ");
    await page.locator("[data-month]").selectOption("10");
    await page.locator("[data-day]").selectOption("1");
    await expect(page.locator("[data-out-greg]")).toContainText("٩ مارس ٢٠٢٧");
  });
});
