import { expect, test } from "@playwright/test";

/** The brand on every page: the head of a page in white on the emerald ground, with its section's picture. */
test("a page opens with its title in white on the emerald ground, and its section's picture", async ({
  page,
}) => {
  for (const path of ["/ar/explore", "/en/prayer", "/ar/books", "/ar/quran/juz/30", "/fr/khatma"]) {
    await page.goto(path);
    const head = page.locator("main .page-head");
    await expect(head.locator("h1")).toHaveCSS("color", "rgb(255, 255, 255)");
    const picture = head.locator("img.ph-icon");
    await expect(picture).toHaveJSProperty("complete", true);
    expect(await picture.evaluate((i: HTMLImageElement) => i.naturalWidth), path).toBe(160);
    // The head reaches both edges, and the page never moves sideways for it.
    const [wide, over] = await head.evaluate((h) => [
      Math.round(h.getBoundingClientRect().width) === document.documentElement.clientWidth,
      document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ]);
    expect(wide, path).toBe(true);
    expect(over, path).toBeLessThanOrEqual(0);
  }
});

test("a surah's sheets keep the page's own colours inside the emerald head", async ({ page }) => {
  await page.goto("/ar/quran/18");
  await page.locator("[data-open-settings]").click();
  const sheet = page.locator("details[data-settings] > .qc-pop");
  await expect(sheet).toBeVisible();
  const [ink, ground] = await sheet.evaluate((s) => {
    const label = s.querySelector(".btn")!;
    return [getComputedStyle(label).color, getComputedStyle(s).backgroundColor];
  });
  expect(ink).not.toBe(ground);
  expect(ink).not.toBe("rgb(255, 255, 255)");
});

test("every section's picture in white stone is there", async ({ request, page }) => {
  await page.goto("/ar/explore");
  const names = await page
    .locator("main img.cicon")
    .evaluateAll((all) => [...new Set(all.map((i) => i.getAttribute("src")!))]);
  expect(names.length).toBeGreaterThan(25);
  for (const n of names)
    expect((await request.get(n.replace("/icons/s/", "/icons/w/"))).status(), n).toBe(200);
});
