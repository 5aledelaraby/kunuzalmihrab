import { expect, test, type Page } from "@playwright/test";
import { stubAudio } from "./helpers";

const button = (page: Page) => page.locator("[data-to-top]");
/** Far down the page, with the wheel, as a person does. */
async function far(page: Page) {
  await page.mouse.move(200, 400);
  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 700);
}

test("far down a long page a button leads back to the top, and leaves the reader alone after a moment", async ({
  page,
}) => {
  await page.goto("/ar/quran/2");
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(400);
  await expect(button(page)).toBeHidden();

  await far(page);
  await expect(button(page)).toHaveAttribute("data-to-top", "ready");
  await expect(button(page)).toBeInViewport({ ratio: 1 });
  await expect(button(page)).toBeHidden({ timeout: 5000 });

  await page.mouse.wheel(0, 300);
  await expect(button(page)).toHaveAttribute("data-to-top", "ready");
  await button(page).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(button(page)).toBeHidden();
});

test("the button never lies on the player or on an ayah's own buttons", async ({ page }) => {
  await stubAudio(page);
  await page.goto("/ar/quran/2");
  await page.locator("[data-play-surah]").first().click();
  await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
  // Paused, so that the page does not follow the recitation while the button is looked at.
  await page.locator(".pbtn.play").click();
  await expect(page.locator(".player")).toHaveAttribute("data-status", "paused");
  await far(page);
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, 137);
    await page.waitForTimeout(300); // the page moves, and the button with it
    await expect(button(page)).toHaveAttribute("data-to-top", "ready");
    const under = await page.evaluate(() => {
      const b = document.querySelector<HTMLElement>("[data-to-top]")!;
      const r = b.getBoundingClientRect();
      const hit = (el: Element) => {
        const o = el.getBoundingClientRect();
        return (
          o.width > 0 && o.left < r.right && o.right > r.left && o.top < r.bottom - 1 && o.bottom > r.top + 1
        );
      };
      return [...document.querySelectorAll(".player, .tabbar, .ayah button, .ayah a, .ayah summary")]
        .filter(hit)
        .map((el) => el.outerHTML.slice(0, 120));
    });
    expect(under).toEqual([]);
  }
});
