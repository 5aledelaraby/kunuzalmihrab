import { expect, test } from "@playwright/test";
test("a stylesheet missing for a moment comes back", async ({ page }) => {
  let asked = 0;
  await page.route(/\/_astro\/Base\.[^/]*\.css/, (r) => (++asked <= 2 ? r.fulfill({ status: 404, body: "" }) : r.continue()));
  await page.goto("/ar/khatma");
  await expect(page.locator(".skip-link")).toHaveCSS("position", "absolute", { timeout: 20000 });
  expect(asked).toBeGreaterThan(2);
});
test("tour goes through the surah page", async ({ page }, info) => {
  await page.goto("/ar/quran/36");
  const next = page.locator(".tour-next");
  await expect(next).toBeVisible({ timeout: 20000 });
  let n = 0;
  while ((await next.isVisible()) && n < 12) {
    n++;
    await page.waitForTimeout(700);
    await page.screenshot({ path: `/tmp/out/${info.project.name}-s${n}.png` });
    await page.mouse.click(5, 300);
    await page.waitForTimeout(500);
  }
  console.log("bubbles", n);
  expect(n).toBeGreaterThan(2);
  expect(n).toBeLessThan(12);
});
