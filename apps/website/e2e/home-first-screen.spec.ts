import { expect, test } from "@playwright/test";

test("the home page opens with the site's name, then one line for installing, then the ayah of the day", async ({
  page,
}) => {
  await page.goto("/ar");
  const top = async (selector: string) => {
    const box = await page.locator(selector).boundingBox();
    expect(box, selector).not.toBeNull();
    return box!.y;
  };
  await expect(page.locator("[data-daily]:not([data-loading])")).toBeVisible();
  const order = [
    await top(".hero"),
    await top("main [data-install-guide]"),
    await top("[data-daily]"),
    await top("[data-tiles-root]"),
  ];
  expect(order).toEqual([...order].sort((a, b) => a - b));

  // The line is closed until it is pressed, and then shows the steps for this very device.
  const line = page.locator("main [data-install-guide]");
  const steps = line.locator("[data-ig-platform]:visible");
  await expect(steps).toHaveCount(0);
  await line.locator("summary").first().click();
  await expect(steps).toHaveCount(1);
});
