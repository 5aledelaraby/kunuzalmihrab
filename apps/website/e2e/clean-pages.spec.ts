/** Small things every page keeps right (review of 26 December 2026). */
import { expect, test } from "@playwright/test";

test("the names in the path at the top of a page stay on one line", async ({ page }) => {
  await page.setViewportSize({ width: 340, height: 700 });
  for (const path of ["/ar/hifz", "/en/prayer", "/ar/stories/adam", "/fr/prayer"]) {
    await page.goto(path);
    const list = page.locator(".breadcrumbs ol");
    const [box, line] = await list.evaluate((ol) => {
      const tops = [...ol.children].map((li) => Math.round(li.getBoundingClientRect().top));
      return [ol.scrollWidth - ol.clientWidth, new Set(tops).size];
    });
    expect(box, path).toBeLessThanOrEqual(0);
    expect(line, path).toBe(1);
  }
});

test("lists of cards have no dots, and the three looks stand side by side", async ({ page }) => {
  await page.goto("/ar/reciters/riwayah/1");
  await expect(page.locator(".riw-list")).toHaveCSS("list-style-type", "none");
  await page.locator("[data-open-site-settings]:visible").first().click();
  const looks = page.locator("[data-site-settings] .theme-opt");
  await expect(looks).toHaveCount(3);
  await expect(looks.first()).toBeVisible();
  const tops = await looks.evaluateAll((all) => all.map((x) => Math.round(x.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
});

test("the opening words of a surah stay clear of the first ayah's card", async ({ page }) => {
  await page.goto("/ar/quran/18");
  const gap = await page.locator(".bismillah").evaluate((b) => {
    const next = b.parentElement!.querySelector(".ayah")!;
    return next.getBoundingClientRect().top - b.getBoundingClientRect().bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(12);
});
