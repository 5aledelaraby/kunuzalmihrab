/** The list of reciters with its search box, wherever a reciter is chosen besides the surah page. */
import { expect, test, type Locator, type Page } from "@playwright/test";
import { expandPlayer, stubAudio } from "./helpers";

async function playing(page: Page) {
  await stubAudio(page);
  await page.goto("/ar/quran/1");
  await page.locator("[data-play-surah]").click();
  await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
}
const rows = (sheet: Locator) => sheet.locator("[role=option]:visible");

test("the reciter's name in the player opens the list, and a found one goes on with the surah", async ({
  page,
}) => {
  await playing(page);
  const name = page.getByTestId("player-reciter");
  const sheet = page.getByRole("dialog", { name: "اختر القارئ" });
  // Its whole height is the finger's, down to the play button.
  const { width, height } = (await name.boundingBox())!;
  expect(height).toBeGreaterThan(30);
  await name.click({ position: { x: width / 2, y: height - 2 } });
  await expect(sheet.locator("[aria-selected=true]")).toBeInViewport();
  // Opened from the name, there are no options to go back to.
  await expect(sheet.getByRole("button")).toHaveCount(1);
  await sheet.getByRole("searchbox", { name: "ابحث عن قارئ" }).fill("منشاوى مجود");
  await expect(rows(sheet).first()).toContainText("المنشاوي");
  await expect(rows(sheet).first()).toContainText("المجود");
  // Space on a row chooses it; it does not reach the player's own Space (play and pause).
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await expect(sheet).toBeHidden();
  await expect(name).toContainText("المنشاوي");
  await expect(name).toBeFocused();
  await expect(page.locator("[data-recitation-picker] [data-list-now]")).toContainText("المنشاوي");
  await expect(page.getByTestId("player-title")).toContainText("الفاتحة");
  await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");

  await name.click();
  await expect(sheet).toBeVisible();
  await page.goBack({ waitUntil: "commit" });
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/ar\/quran\/1$/);
});

test("the same list opens from the player's options and from its full view", async ({ page }) => {
  await playing(page);
  await expandPlayer(page);
  await page.locator(".player-sheet .sheet-link").click();
  const sheet = page.locator(".player-sheet");
  await sheet.getByRole("searchbox").fill("العفاسي");
  await expect(rows(sheet).first()).toContainText("العفاسي");
  await sheet.locator(".back").click();
  await expect(sheet.locator(".sheet-link")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  await page.getByTestId("player-expand").click();
  await page.locator(".np-who").click();
  await expect(page.locator(".np")).toBeHidden();
  await expect(sheet.getByRole("searchbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
});

for (const [path, label] of [
  ["/ar/hifz", "صفحة التسميع"],
  ["/ar/media", "صانع الفيديو"],
])
  test(`the reciter of a form is found by a part of the name (${label})`, async ({ page }) => {
    await page.route("**/audio-timing/reads.json", (r) =>
      r.fulfill({ json: { recitations: [900002, 900007, 123] } }),
    );
    await page.goto(path!);
    const select = page.locator("select[data-reciter]");
    const field = page.locator("select[data-reciter] + details");
    await expect(field.locator("[data-list-now]")).toContainText("العفاسي");
    await page.evaluate(() =>
      document
        .querySelector("select[data-reciter]")!
        .addEventListener("change", () => (document.title = "changed")),
    );
    await field.locator("summary").click();
    const sheet = field.getByRole("dialog", { name: /القارئ/ });
    await expect(rows(sheet)).toHaveCount(3);
    await sheet.getByRole("searchbox").fill("عبدالباسط");
    await expect(rows(sheet)).toHaveCount(1);
    await rows(sheet).first().click();
    await expect(sheet).toBeHidden();
    await expect(field.locator("[data-list-now]")).toContainText("عبد الباسط");
    await expect(select).toHaveValue("900002");
    await expect(page).toHaveTitle("changed");
  });
