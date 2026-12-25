/**
 * The reading bar folds once reading has started. Folding changes the height of the page, and the browser
 * moves the page by as much: wherever the reader stops, the bar and the page must come to rest.
 */
import { expect, test, type Page } from "@playwright/test";

const compact = (page: Page) =>
  page.locator("[data-reader-bar]").evaluate((b) => b.classList.contains("is-compact"));

/** How often the bar or the page moves in half a second, the reader's hand being still. */
const moves = (page: Page) =>
  page.evaluate(async () => {
    const bar = document.querySelector("[data-reader-bar]");
    let last = "";
    let n = -1;
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => requestAnimationFrame(r));
      const now = `${Math.round(scrollY)} ${bar?.classList.contains("is-compact")}`;
      if (now !== last) n++;
      last = now;
    }
    return n;
  });
const scrollTo = async (page: Page, y: number) => {
  await page.evaluate((to) => window.scrollTo(0, to), y);
  await page.waitForTimeout(200);
};

for (const [name, path] of [
  ["a surah", "/ar/quran/1"],
  ["a page of the mushaf", "/ar/quran/page/1"],
] as const)
  test(`the reading bar rests wherever the reader stops: ${name}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("[data-reader-bar]")).toBeVisible();
    // Down past the line where it folds, and back up past the line where it opens.
    const down = [60, 100, 140, 155, 161, 164, 168, 172, 180, 220];
    for (const y of [...down, ...[...down].reverse()]) {
      await scrollTo(page, y);
      expect(await moves(page), `at ${y}`).toBe(0);
    }
    await scrollTo(page, 600);
    expect(await compact(page)).toBe(true);
    await scrollTo(page, 0);
    expect(await compact(page)).toBe(false);
  });
