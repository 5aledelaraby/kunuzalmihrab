/**
 * The memorization section, reciting aloud: Chromium's fake microphone records, and the
 * speech-to-text endpoint (/recite, Workers AI in production) is answered by the test.
 */
import { expect, test, type Page } from "@playwright/test";
import { choose } from "./helpers";

test.use({
  permissions: ["microphone"],
  launchOptions: {
    ...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {}),
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
  },
});

/** Answers /recite: the first part gets these words (with times), later parts nothing. */
async function answer(page: Page, text: string) {
  let first = true;
  await page.route("**/recite", (route) => {
    const words = first ? text.split(" ").map((w, i) => [w, i * 0.6, i * 0.6 + 0.5]) : [];
    const body = { text: first ? text : "", speech: first ? 3 : 0, words };
    first = false;
    return route.fulfill({ json: body });
  });
}

test("recite aloud ayah by ayah: each word marked right or missing, and a report", async ({ page }) => {
  const heard = ["قل هو الله احد", "الله"];
  await page.route("**/recite", (route) => route.fulfill({ json: { text: heard.shift() ?? "", speech: 2 } }));
  await page.goto("/ar/hifz");
  await choose(page, "[data-surah]", "112");
  await choose(page, "[data-to]", "2");
  await page.click('[data-tab="test"]');
  // The AI engine (the instant one needs the browser's speech service, absent here).
  await page.locator("[data-group=engine] [data-v=ai]").dispatchEvent("click");
  // Live recitation is the default; this one goes ayah by ayah.
  await expect(page.locator("[data-group=tmode] [data-v=live]")).toHaveAttribute("aria-pressed", "true");
  await page.click("[data-group=tmode] [data-v=voice]");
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
  // The mistake is kept, with a play button for the reader's voice there.
  await expect(page.locator("[data-result-wrong] .hz-mistake button").first()).toBeVisible();
});

test("live recitation: hidden words appear as recited, a session with its result, history and badge", async ({
  page,
}) => {
  await answer(page, "قل هو الله احد الله الصمد لم يلد ولم يولد ولم يكن له كفوا احد");
  await page.goto("/ar/hifz");
  await choose(page, "[data-surah]", "112");
  await page.click('[data-tab="test"]');
  // The AI engine (the instant one needs the browser's speech service, absent here).
  await page.locator("[data-group=engine] [data-v=ai]").dispatchEvent("click");
  await page.click("[data-start-test]");
  await expect(page.locator("[data-live]")).toBeVisible();
  // Stays on this surah when it ends, also when its last words are heard before «finish» is pressed.
  await page.uncheck("[data-auto-next]");
  // Hidden, except the first word of each ayah.
  await expect(page.locator("[data-live-text] .hz-w")).toHaveCount(15);
  await expect(page.locator("[data-live-text] .is-masked")).toHaveCount(11);
  await page.click("[data-live-mic]");
  await expect(page.locator("[data-live-finish]")).toBeVisible();
  await page.waitForTimeout(1500);
  await page.click("[data-live-peek]");
  await expect(page.locator("[data-live-peeks]")).toHaveText("١");
  // The bar moves while recognized words appear (not «stable» for a pointer click): press it directly.
  await page.locator("[data-live-finish]").dispatchEvent("click");
  await expect(page.locator("[data-result]")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("[data-live-text] .hz-ok")).toHaveCount(15);
  // The peeked ayah counts as not yet secure.
  await expect(page.locator("[data-result-score]")).toContainText("الصحيح ٣ من ٤");
  await expect(page.locator("[data-result-meta]")).toContainText("١٥ من ١٥ كلمة");
  await expect(page.locator("[data-result-badges]")).toContainText("أول تسميع مباشر");
  await page.click('[data-tab="progress"]');
  await expect(page.locator("[data-sessions] li").first()).toContainText("تسميع مباشر");
  await expect(page.locator("[data-kpis]")).toContainText("٣");
});

test("live recitation marks a wrong word and keeps it in the mistakes overview", async ({ page }) => {
  await answer(page, "قل هو الله واحد الله الصمد");
  await page.goto("/ar/hifz");
  await choose(page, "[data-surah]", "112");
  await page.click('[data-tab="test"]');
  // The AI engine (the instant one needs the browser's speech service, absent here).
  await page.locator("[data-group=engine] [data-v=ai]").dispatchEvent("click");
  await page.click("[data-group=hpat] [data-v=none]");
  await page.click("[data-start-test]");
  await expect(page.locator("[data-live-text] .is-masked")).toHaveCount(0);
  await page.click("[data-live-mic]");
  await page.waitForTimeout(1500);
  // The bar moves while recognized words appear (not «stable» for a pointer click): press it directly.
  await page.locator("[data-live-finish]").dispatchEvent("click");
  await expect(page.locator("[data-result]")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("[data-live-text] .hz-bad")).toHaveCount(1);
  // Ayahs 1 and 2 were recited; the rest was not reached and is not counted.
  await expect(page.locator("[data-result-score]")).toContainText("الصحيح ١ من ٢");
  await expect(page.locator("[data-result-wrong]")).toContainText("واحد");
  await page.click('[data-tab="progress"]');
  await expect(page.locator("[data-weak-ayahs] li").first()).toContainText("الإخلاص");
  await expect(page.locator("[data-weak-words] li").first()).toContainText("واحد");
});
