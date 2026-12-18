/**
 * The Content-Security-Policy lists every inline script by its hash (astro.config.mjs): no page
 * may have an inline script the policy blocks.
 */
import { expect, test } from "@playwright/test";

for (const path of [
  "/ar",
  "/en",
  "/ar/quran/36",
  "/ar/prayer",
  "/ar/hifz",
  "/ar/tajweed/check",
  "/ar/no-such-page",
]) {
  test(`no script blocked by the CSP on ${path}`, async ({ page }) => {
    const blocked: string[] = [];
    page.on("console", (m) => {
      if (/Content Security Policy|Content-Security-Policy/i.test(m.text())) blocked.push(m.text());
    });
    const res = await page.goto(path);
    expect(res?.headers()["content-security-policy"] ?? "").toContain("'sha256-");
    await page.waitForLoadState("networkidle");
    expect(blocked).toEqual([]);
  });
}
