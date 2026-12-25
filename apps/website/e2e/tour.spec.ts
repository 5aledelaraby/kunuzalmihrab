import { expect, test, type Page } from "@playwright/test";

/** A visitor who has never been here: the other tests start with the tours switched off. */
test.use({ storageState: { cookies: [], origins: [] } });

const tour = (page: Page) => page.locator(".tour");

/** Presses in a corner of the page, far from the bubble's buttons. */
const pressAnywhere = (page: Page) => page.mouse.click(6, 300);

test("the first visit to a section explains it; a press anywhere goes on, and it is not said twice", async ({
  page,
}) => {
  await page.goto("/ar/khatma");
  await expect(tour(page)).toBeVisible();
  await expect(page.locator(".tour-say")).toContainText("تختم");
  await expect(page.locator(".tour-at")).toHaveText("١ / ٢");
  await pressAnywhere(page);
  await expect(page.locator(".tour-at")).toHaveText("٢ / ٢");
  await expect(page.locator(".tour-skip")).toBeHidden();
  await pressAnywhere(page);
  await expect(tour(page)).toHaveCount(0);

  await page.reload();
  await page.waitForTimeout(2000);
  await expect(tour(page)).toHaveCount(0);
  // Another section has a tour of its own.
  await page.goto("/ar/hijri");
  await expect(tour(page)).toBeVisible();
});

test("the bubble stays inside the screen and beside what it speaks of", async ({ page }) => {
  await page.goto("/ar/hifz");
  await expect(tour(page)).toBeVisible();
  const { width, height } = page.viewportSize()!;
  for (let i = 0; i < 12 && (await tour(page).count()) > 0; i++) {
    // The page scrolls to the next control.
    await page.waitForTimeout(700);
    const bubble = (await page.locator(".tour-bubble").boundingBox())!;
    expect(bubble.x).toBeGreaterThanOrEqual(0);
    expect(bubble.y).toBeGreaterThanOrEqual(0);
    expect(bubble.x + bubble.width).toBeLessThanOrEqual(width);
    expect(bubble.y + bubble.height).toBeLessThanOrEqual(height);
    const ring = (await page.locator(".tour-ring").boundingBox())!;
    expect(ring.y + ring.height).toBeGreaterThan(0);
    expect(ring.y).toBeLessThan(height);
    await page.locator(".tour-next").click();
  }
  await expect(tour(page)).toHaveCount(0);
});

test("the keyboard goes through the tour, and Escape ends it", async ({ page }) => {
  await page.goto("/en/quran");
  await expect(tour(page)).toBeVisible();
  await expect(page.locator(".tour-next")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".tour-at")).toHaveText("2 / 3");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".tour-at")).toHaveText("1 / 3");
  await page.keyboard.press("Enter");
  await expect(page.locator(".tour-at")).toHaveText("2 / 3");
  await page.keyboard.press("Escape");
  await expect(tour(page)).toHaveCount(0);
});

test("the settings show the tour again; someone who skips three is left alone", async ({ page }) => {
  for (const section of ["khatma", "hijri", "games"]) {
    await page.goto(`/ar/${section}`);
    await page.locator(".tour-skip, .tour-next").first().waitFor();
    await page.keyboard.press("Escape");
    await expect(tour(page)).toHaveCount(0);
  }
  await page.goto("/ar/radio");
  await page.waitForTimeout(2000);
  await expect(tour(page)).toHaveCount(0);
  await page.locator("[data-open-site-settings]:visible").first().click();
  await page.locator("[data-tour-again]:visible").click();
  await expect(tour(page)).toBeVisible();
});

test("a link to one ayah is read in peace", async ({ page }) => {
  await page.goto("/ar/quran/112#ayah-2");
  await page.waitForTimeout(2500);
  await expect(tour(page)).toHaveCount(0);
});
