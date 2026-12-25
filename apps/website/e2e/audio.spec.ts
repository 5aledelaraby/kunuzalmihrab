import { expect, test } from "@playwright/test";
import { expandPlayer, stubAudio, openReciters } from "./helpers";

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
    await page.getByRole("button", { name: "السورة التالية" }).click();
    await expect(page.getByTestId("player-title")).toContainText("البقرة");
    const repeat = page.locator(".chip[data-repeat='all']");
    await repeat.click();
    await expect(repeat).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "1.25×" }).click();
    const rate = await page.getByTestId("audio").evaluate((a: HTMLAudioElement) => a.playbackRate);
    expect(rate).toBe(1.25);
  });

  test("the options sheet takes the focus, keeps it, and gives it back", async ({ page }) => {
    await stubAudio(page);
    await page.goto("/ar/quran/1");
    await page.locator("[data-play-surah]").click();
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
    const options = page.getByTestId("player-options");
    const sheet = page.locator(".player-sheet");
    await options.focus();
    await page.keyboard.press("Enter");
    await expect(sheet).toBeFocused();
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press("Tab");
      expect(await sheet.evaluate((s) => s.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(options).toBeFocused();
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
  });

  test("keeps playing across page navigation", async ({ page }) => {
    await stubAudio(page);
    await page.goto("/ar/quran/1");
    await page.locator("[data-play-surah]").click();
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
    await page.evaluate(() => ((window as unknown as { __marker: boolean }).__marker = true));
    // Header menu on wide screens, bottom tab bar on phones.
    await page.locator('a[href="/ar/quran"]:visible').first().click();
    await expect(page).toHaveURL(/\/ar\/quran$/);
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

  test("play after pause continues from the same point", async ({ page }) => {
    await stubAudio(page);
    await page.goto("/ar/quran/1");
    await page.locator("[data-play-surah]").click();
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
    const audio = page.getByTestId("audio");
    await page.getByTestId("player-toggle").click();
    await expect(page.locator(".player")).toHaveAttribute("data-status", "paused");
    // Resuming must not reload the file (a reload starts it again from the beginning).
    await audio.evaluate((a: HTMLAudioElement) => {
      (window as unknown as { __reloads: number }).__reloads = 0;
      a.addEventListener("loadstart", () => (window as unknown as { __reloads: number }).__reloads++);
    });
    await page.getByTestId("player-toggle").click();
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
    expect(await page.evaluate(() => (window as unknown as { __reloads: number }).__reloads)).toBe(0);
  });

  test("changing the reciter while playing keeps playing the same surah", async ({ page }) => {
    await stubAudio(page);
    await page.goto("/ar/quran/1");
    await page.locator("[data-play-surah]").click();
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
    const audio = page.getByTestId("audio");
    const before = await audio.evaluate((a: HTMLAudioElement) => a.src);
    const sheet = await openReciters(page);
    const other = sheet.locator('[role=option][aria-selected=false]:not([data-recitation^="900"])').first();
    const id = await other.getAttribute("data-recitation");
    await other.click();
    await expect(sheet).toBeHidden();
    await expect(page.locator("[data-recitation-picker]")).toHaveAttribute("data-value", id ?? "");
    await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.src)).not.toBe(before);
    await expect(page.getByTestId("player-title")).toContainText("الفاتحة");
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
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
    await page.locator(".player-sheet select").selectOption("15");
    await expect(page.locator(".player-sheet select")).toHaveValue("on");
  });
});
