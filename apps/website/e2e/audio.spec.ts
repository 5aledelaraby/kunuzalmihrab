import { expect, test } from "@playwright/test";
import { expandPlayer, stubAudio } from "./helpers";

test.describe("audio player", () => {
  test("listen plays the surah from the default recitation", async ({ page }) => {
    await stubAudio(page);
    await page.goto("/ar/quran/1");
    await page.locator("[data-play-surah]").click();
    const player = page.locator(".player");
    await expect(player).toBeVisible();
    await expect(page.getByTestId("player-title")).toContainText("الفاتحة");
    await expect(player).toHaveAttribute("data-status", "playing");
    const src = await page.getByTestId("audio").evaluate((a: HTMLAudioElement) => a.src);
    expect(src).toMatch(/^https:\/\/.+\/001\.mp3$/);
  });

  test("next track, repeat and speed controls", async ({ page }) => {
    await stubAudio(page);
    await page.goto("/ar/quran/1");
    await page.locator("[data-play-surah]").click();
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
    await expandPlayer(page);
    await page.getByRole("button", { name: "التالي" }).click();
    await expect(page.getByTestId("player-title")).toContainText("البقرة");
    const repeat = page.locator(".pbtn[data-mode]");
    await repeat.click();
    await expect(repeat).toHaveAttribute("data-mode", "all");
    await page.locator(".pbtn.speed").click();
    const rate = await page.getByTestId("audio").evaluate((a: HTMLAudioElement) => a.playbackRate);
    expect(rate).toBe(1.25);
  });

  test("keeps playing across page navigation", async ({ page }) => {
    await stubAudio(page);
    await page.goto("/ar/quran/1");
    await page.locator("[data-play-surah]").click();
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
    await page.evaluate(() => ((window as unknown as { __marker: boolean }).__marker = true));
    // Header menu on wide screens, bottom tab bar on phones.
    await page.locator('a[href="/ar/reciters"]:visible').first().click();
    await expect(page).toHaveURL(/\/ar\/reciters$/);
    expect(await page.evaluate(() => (window as unknown as { __marker?: boolean }).__marker)).toBe(true);
    await expect(page.locator(".player")).toBeVisible();
    await expect(page.getByTestId("player-title")).toContainText("الفاتحة");
  });

  test("a reciter page plays a chosen surah from that recitation", async ({ page }) => {
    await stubAudio(page);
    await page.goto("/ar/reciters/123");
    const button = page.locator("[data-play-recitation][data-play-surah='36']").first();
    await button.locator("xpath=ancestor::details[1]/summary").click();
    await button.click();
    await expect(page.getByTestId("player-title")).toContainText("يس");
    const src = await page.getByTestId("audio").evaluate((a: HTMLAudioElement) => a.src);
    expect(src).toMatch(/\/036\.mp3$/);
  });

  test("a missing file ends in a clear error with a retry button", async ({ page }) => {
    await stubAudio(page, { failPattern: /001\.mp3$/ });
    await page.goto("/ar/quran/1");
    await page.locator("[data-play-surah]").click();
    await expect(page.locator(".player")).toHaveAttribute("data-status", "error");
    await expect(page.locator(".player-status")).toContainText("تعذّر تشغيل");
    await expect(page.getByRole("button", { name: "إعادة المحاولة" })).toBeVisible();
  });

  test("resumes the last session after reload (paused)", async ({ page }) => {
    await stubAudio(page);
    await page.goto("/ar/quran/1");
    await page.locator("[data-play-surah]").click();
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    await page.reload();
    await expect(page.getByTestId("player-title")).toContainText("الفاتحة");
    await expect(page.locator(".player")).toHaveAttribute("data-status", "paused");
  });

  test("sleep timer is reachable on phones via the panel", async ({ page }) => {
    await stubAudio(page);
    await page.goto("/ar/quran/1");
    await page.locator("[data-play-surah]").click();
    await expandPlayer(page);
    await page.getByRole("button", { name: "قائمة التشغيل" }).click();
    await page.locator(".player-panel select").selectOption("15");
    await expect(page.locator(".player-panel select")).toHaveValue("on");
  });
});
