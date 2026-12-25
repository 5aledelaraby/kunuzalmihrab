import { expect, test } from "@playwright/test";
test.use({
  viewport: { width: 393, height: 750 }, isMobile: true, hasTouch: true,
  userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143 Version/11.1.1 Safari/605.1.15",
  permissions: ["microphone"],
  launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=/tmp/w/mic.wav"] },
});
test("three real searches in one tab, then the recitation page", async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true })));
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, "maxTouchPoints", { get: () => 5 }));
  page.on("response", async (r) => { if (new URL(r.url()).pathname === "/recite") console.log("recite", r.url().split("?")[1], r.status(), r.request().postDataBuffer()?.length, await r.text().catch(() => "")); });
  await page.goto("https://kunuzalmihrab.com/ar/quran/112");
  await page.locator("[data-play-surah]").click();
  await page.getByTestId("player-reciter").click();
  const sheet = page.getByRole("dialog", { name: "اختر القارئ" });
  const mic = sheet.locator(".sl-mic");
  for (let i = 1; i <= 3; i++) {
    const t = Date.now();
    await mic.click();
    await expect(mic).toHaveClass(/is-listening/, { timeout: 10_000 });
    await expect(mic).toHaveAttribute("aria-pressed", "false", { timeout: 20_000 });
    console.log(i, Date.now() - t, "ms box:", await sheet.getByRole("searchbox").inputValue(), "| first:", await sheet.locator("[role=option]:visible").first().textContent(), "| line:", await sheet.locator(".sl-status").textContent(), "| player:", await page.locator(".player").getAttribute("data-status"));
  }
  await page.screenshot({ path: process.env.OUT + "/live.png" });
  await expect(sheet.locator("[role=option]:visible").first()).toContainText("الحصري");
});
