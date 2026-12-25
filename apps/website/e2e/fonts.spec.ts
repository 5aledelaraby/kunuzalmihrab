/** The Arabic words of the interface are drawn in the site's own font, regular and semibold. */
import { expect, test } from "@playwright/test";

test("regular and semibold Arabic text use the site's font", async ({ page }) => {
  await page.goto("/ar/hadith");
  await page.evaluate(() => document.fonts.ready);
  // A face's status is "loaded" only when some text on the page asked for it; a preloaded file alone is not.
  const used = await page.evaluate(() =>
    [...document.fonts]
      .filter((f) => f.family.includes("IBM Plex Sans Arabic") && /U\+0?600-6FF/i.test(f.unicodeRange))
      .map((f) => `${f.weight} ${f.status}`)
      .sort(),
  );
  expect(used).toEqual(["400 500 loaded", "600 800 loaded"]);
});
