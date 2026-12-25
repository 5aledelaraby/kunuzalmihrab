import { expect, test } from "@playwright/test";
const shot = (n: string, p: string) => `/tmp/out/${p}-${n}.png`;
for (const [n, path, select, typed, name] of [
  ["hifz", "hifz", "[data-surah]", "كهف", "الكهف"],
  ["media", "media", "[data-surah]", "36", "يس"],
  ["hijri", "hijri", "[data-month]", "رمضان", "رمضان"],
  ["check", "tajweed/check", "[data-surah]", "ملك", "الملك"],
] as const)
  test(n, async ({ page }, info) => {
    await page.addInitScript(() => localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true })));
    await page.goto(`/ar/${path}`);
    const box = page.locator(`${select} + .list-pick`);
    await box.locator("summary").click();
    await box.getByRole("searchbox").fill(typed);
    await expect(box.locator("[role=option]:visible").first()).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: shot(n, info.project.name) });
    await box.locator("[role=option]:visible").first().click();
    await expect(box.locator("summary")).toContainText(name);
  });
test("tour", async ({ page }, info) => {
  await page.goto("/ar/hifz");
  await expect(page.locator(".tour-next")).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: shot("tour", info.project.name) });
});
