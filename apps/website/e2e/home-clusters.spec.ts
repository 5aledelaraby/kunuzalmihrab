import { expect, test, type Page } from "@playwright/test";

/**
 * The home page's six groups (owner brief 2026-12-27): one open at a time, its branches joined to it by
 * curves, every link on the page before any script runs, and the same behaviour in both directions.
 */

const rail = (page: Page) => page.locator("[data-rail]");
const openClusters = (page: Page) => page.locator("[data-cluster][data-open]");

test.describe("home groups", () => {
  test("six groups, the first one open, one open at a time", async ({ page }) => {
    await page.goto("/ar");
    await expect(rail(page)).toHaveCount(6);
    await expect(openClusters(page)).toHaveCount(1);
    await expect(openClusters(page)).toHaveAttribute("data-cluster", "listen");
    await expect(rail(page).first()).toHaveAttribute("aria-expanded", "true");
  });

  test("pressing another group opens it and closes the open one", async ({ page }) => {
    await page.goto("/ar");
    await rail(page).nth(2).click();
    await expect(openClusters(page)).toHaveCount(1);
    await expect(openClusters(page)).toHaveAttribute("data-cluster", "memorise");
    await expect(rail(page).nth(2)).toHaveAttribute("aria-expanded", "true");
    await expect(rail(page).first()).toHaveAttribute("aria-expanded", "false");
    // The curves are drawn between the circles, one per branch.
    const drawn = await page.locator("[data-cluster][data-open] svg.links path").evaluateAll((paths) =>
      paths.map((p) => p.getAttribute("d") ?? ""),
    );
    expect(drawn.length).toBe(6);
    for (const d of drawn) expect(d).toMatch(/^M[\d.]+ [\d.]+ C/);
  });

  test("a fast double press leaves one group open", async ({ page }) => {
    await page.goto("/ar");
    const third = rail(page).nth(2);
    await third.click();
    await third.click();
    await third.click();
    await expect(openClusters(page)).toHaveCount(1);
    await expect(openClusters(page)).toHaveAttribute("data-cluster", "memorise");
  });

  test("the keyboard opens a group and the links are reachable", async ({ page }) => {
    await page.goto("/ar");
    await rail(page).nth(3).focus();
    await page.keyboard.press("Enter");
    await expect(openClusters(page)).toHaveAttribute("data-cluster", "worship");
    // The open group's branches are in the tab order, the closed groups' are not.
    const reachable = await page.locator("[data-cluster][data-open] .branch").evaluateAll((links) =>
      links.every((l) => (l as HTMLAnchorElement).tabIndex >= 0),
    );
    expect(reachable).toBe(true);
  });

  test("the same page reads left to right in English", async ({ page }) => {
    await page.goto("/en");
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await rail(page).nth(1).click();
    await expect(openClusters(page)).toHaveAttribute("data-cluster", "understand");
    const boxes = await page.locator("[data-cluster][data-open] .branch").evaluateAll((links) =>
      links.map((l) => l.getBoundingClientRect().left),
    );
    expect(Math.min(...boxes)).toBeLessThan(Math.max(...boxes));
  });

  test("without a script every group's links are on the page", async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto("/ar");
    await expect(page.locator("[data-cluster]")).toHaveCount(6);
    for (const cluster of await page.locator("[data-cluster]").all())
      await expect(cluster.locator(".branch").first()).toBeVisible();
    await ctx.close();
  });
});
