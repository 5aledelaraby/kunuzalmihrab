/**
 * The memorization section, reciting aloud: Chromium's fake microphone records, and the
 * speech-to-text endpoint (/recite, Workers AI in production) is answered by the test.
 */
import { expect, test } from "@playwright/test";

// A fake microphone; the speech-to-text endpoint is answered by the test.
test.use({
  permissions: ["microphone"],
  launchOptions: {
    ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}),
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
  },
});

test("recite aloud: each word marked right or missing, a report, and an assignment link", async ({
  page,
}) => {
  const heard = ["قل هو الله احد", "الله"];
  await page.route("**/recite", (route) => route.fulfill({ json: { text: heard.shift() ?? "", speech: 2 } }));
  await page.goto("/ar/hifz");
  await page.selectOption("[data-surah]", "112");
  await page.selectOption("[data-to]", "2");
  await page.click('[data-tab="test"]');
  await expect(page.locator("[data-group=tmode] [data-v=voice]")).toHaveAttribute("aria-pressed", "true");
  await page.click("[data-start-test]");
  await page.click("[data-mic]");
  await expect(page.locator("[data-mic]")).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(1200);
  await page.click("[data-mic]");
  await expect(page.locator("[data-test-words] .hz-ok")).toHaveCount(4);
  await expect(page.locator("[data-heard]")).toContainText("قل هو الله احد");
  await expect(page.locator("[data-score]")).toContainText("١٠٠٪");
  await expect(page.locator('[data-grade="1"]')).toHaveClass(/is-suggested/);
  await page.click('[data-grade="1"]');
  // The second ayah: «الصمد» was not said.
  await page.click("[data-mic]");
  await page.waitForTimeout(1200);
  await page.click("[data-mic]");
  await expect(page.locator("[data-test-words] .hz-miss")).toHaveCount(1);
  await expect(page.locator("[data-score]")).toContainText("٥٠٪");
  await expect(page.locator('[data-grade="0"]')).toHaveClass(/is-suggested/);
  await page.click('[data-grade="0"]');
  await expect(page.locator("[data-result-score]")).toContainText("الصحيح ١ من ٢");
  await expect(page.locator("[data-result-wrong]")).toContainText("ناقصة");
  await expect(page.locator("[data-share-recordings]")).toBeVisible();

  // A teacher's assignment link opens the same passage for the student.
  await page.click('[data-tab="teacher"]');
  await page.fill("[data-teacher-name]", "الشيخ أحمد");
  await page.click("[data-make-link]");
  const link = await page.locator("[data-link-out]").inputValue();
  expect(link).toContain("w=1&s=112&f=1&t=2&task=voice");
  await page.goto(link.replace(/^https?:\/\/[^/]+/, ""));
  await expect(page.locator("[data-assign]")).toBeVisible();
  await expect(page.locator("[data-assign-text]")).toContainText("الإخلاص");
  await expect(page.locator("[data-assign-text]")).toContainText("الشيخ أحمد");
  await page.click("[data-assign-start]");
  await expect(page.locator("[data-test-ref]")).toContainText("الآية ١");
});
