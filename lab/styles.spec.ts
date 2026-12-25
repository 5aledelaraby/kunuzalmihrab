import { expect, test } from "@playwright/test";

test("a stylesheet that was missing for a moment (a new version going up) is asked for again", async ({
  page,
}) => {
  let asked = 0;
  await page.route(/\/_astro\/Base\.[^/]*\.css/, (route) =>
    ++asked <= 2 ? route.fulfill({ status: 404, body: "" }) : route.continue(),
  );
  await page.goto("/ar/khatma");
  // Without the site's styles this link shows as a plain line at the top.
  await expect(page.locator(".skip-link")).toHaveCSS("position", "absolute");
  expect(asked).toBeGreaterThan(2);
});
