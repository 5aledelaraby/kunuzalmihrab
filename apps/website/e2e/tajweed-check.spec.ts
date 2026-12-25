/**
 * «Correct your recitation»: the tajweed model runs in the browser (WebAssembly).
 * Chromium's fake microphone records a test tone; the test checks that the model loads
 * and analyses it under the page's own CSP, and that only this page may run WebAssembly.
 */
import { expect, test } from "@playwright/test";
import { choose } from "./helpers";

test.use({
  permissions: ["microphone"],
  launchOptions: {
    ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}),
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
  },
});

test("only the checker page may compile WebAssembly", async ({ request }) => {
  const checker = await request.get("/ar/tajweed/check");
  expect(checker.status()).toBe(200);
  const csp = checker.headers()["content-security-policy"] ?? "";
  expect(csp).toContain("'wasm-unsafe-eval'");
  expect(csp).not.toContain("'unsafe-eval' ");
  const lesson = await request.get("/ar/tajweed");
  expect(lesson.headers()["content-security-policy"] ?? "").not.toContain("wasm-unsafe-eval");
  const home = await request.get("/ar");
  expect(home.headers()["content-security-policy"] ?? "").not.toContain("wasm-unsafe-eval");
});

test("record an ayah: the model loads and the words are listed", async ({ page }) => {
  test.setTimeout(180_000);
  const blocked: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy|wasm-unsafe-eval|WebAssembly/i.test(m.text())) blocked.push(m.text());
  });
  await page.goto("/ar/tajweed/check");
  await choose(page, "[data-surah]", "112");
  await page.fill("[data-ayah]", "1");
  await page.click("[data-record]");
  await expect(page.locator("[data-record]")).toHaveClass(/is-on/);
  await page.waitForTimeout(3000);
  await page.click("[data-record]");
  await expect(page.locator("[data-result]")).toBeVisible({ timeout: 150_000 });
  await expect(page.locator("[data-words] > li").first()).toBeVisible();
  expect(blocked).toEqual([]);
  // A second recording on the same page works too (the audio context is kept, not remade).
  await page.click("[data-again]");
  await page.click("[data-record]");
  await expect(page.locator("[data-record]")).toHaveClass(/is-on/);
  await page.waitForTimeout(2500);
  await page.click("[data-record]");
  await expect(page.locator("[data-result]")).toBeVisible({ timeout: 60_000 });
});
