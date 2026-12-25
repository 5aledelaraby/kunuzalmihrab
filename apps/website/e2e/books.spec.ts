import { expect, test, type Page } from "@playwright/test";
import { stubAudio } from "./helpers";

const text = (page: Page) => page.locator("[data-text]");

test("a book is found by its name or its author", async ({ page }) => {
  await page.goto("/ar/books");
  const find = page.locator("[data-find] input");
  await find.fill("رياض الصالح");
  await expect(page.locator("[data-found] a").first()).toHaveAttribute("href", "/ar/books/riyad-salihin");
  await find.fill("النووي");
  await expect(page.locator("[data-found]")).toContainText("رياض الصالحين");
  await find.fill("كتاب ليس له وجود");
  await expect(page.locator("[data-found] a")).toHaveCount(0);
  await expect(page.locator("[data-found]")).not.toBeEmpty();
});

test("a book opens, goes on as one scrolls, and Back leads to its page", async ({ page }) => {
  await page.goto("/ar/books/riyad-salihin");
  await expect(page.locator(".site-header")).toBeVisible();
  await page.locator("[data-start]").click();
  await expect(text(page)).toContainText("الحمد لله الواحد القهار");
  await expect(page).toHaveURL(/#1$/);
  await expect(page.locator(".site-header")).toBeHidden();
  await expect.poll(() => page.locator(".bk-part").count()).toBeGreaterThan(1);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.locator(".bk-part").count()).toBeGreaterThan(2);
  await page.goBack();
  await expect(page.locator(".site-header")).toBeVisible();
  await expect(page.locator(".bk-about h1")).toHaveText("رياض الصالحين");
  // The place is remembered.
  await page.reload();
  await page.locator("[data-resume]").click();
  await expect(text(page).locator("p").first()).toBeVisible();
});

test("contents lead to a chapter, and Back closes the sheet or returns to the place before", async ({
  page,
}) => {
  await page.goto("/ar/books/riyad-salihin#1");
  await expect(text(page)).toContainText("الحمد لله");
  await page.locator("[data-top] [data-show=contents]").last().click();
  const sheet = page.locator("dialog[data-sheet=contents]");
  await expect(sheet).toBeVisible();
  await page.goBack();
  await expect(sheet).toBeHidden();
  await expect(text(page)).toBeVisible();
  await page.locator("[data-top] [data-show=contents]").last().click();
  await page.locator("[data-toc-filter]").fill("كتاب السلام");
  await page.locator("[data-toc] a", { hasText: /^كتاب السلام$/ }).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator("[data-chapter]")).toContainText("السلام");
  await page.goBack();
  await expect(text(page)).toContainText("الحمد لله الواحد القهار");
});

test("the same button pressed twice, and one sheet after another, never leave the page stuck", async ({
  page,
}) => {
  await page.goto("/ar/books/bulugh-maram#2");
  await expect(text(page).locator("p").first()).toBeVisible();
  for (const name of ["contents", "search", "settings", "settings", "contents"]) {
    await page.locator(`[data-top] [data-show=${name}]`).last().click();
    await expect(page.locator(`dialog[data-sheet=${name}]`)).toBeVisible();
    await page.locator(`dialog[data-sheet=${name}] [data-close]`).click();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
  }
  await page.locator("[data-next]").click();
  await expect(page).toHaveURL(/#3/);
  await page.locator("[data-prev]").click();
  await expect(page).toHaveURL(/#2/);
});

test("words are found inside a book and highlighted where they stand", async ({ page }) => {
  await page.goto("/ar/books/riyad-salihin#1");
  await page.locator("[data-top] [data-show=search]").click();
  await page.locator("[data-q]").fill("إنما الأعمال بالنيات");
  const first = page.locator("[data-results] .bk-hit").first();
  await expect(first.locator("mark").first()).toBeVisible();
  await first.click();
  await expect(text(page).locator("mark").first()).toBeVisible();
});

test("words are found across the books, and a result opens its book there", async ({ page }) => {
  await page.goto("/ar/books/search");
  await page.locator("[data-form] input[type=search]").fill("إنما الأعمال بالنيات");
  const first = page.locator("[data-results] .bk-hit").first();
  await expect(first).toBeVisible();
  await expect(page.locator("[data-books] button").nth(1)).toBeVisible();
  await expect(page).toHaveURL(/q=/);
  await first.click();
  await expect(page).toHaveURL(/\/ar\/books\/[a-z0-9-]+#\d+/);
  await expect(text(page).locator("p").first()).toBeVisible();
});

test("with a recitation open, the book's bar and a paragraph's actions stay in reach", async ({ page }) => {
  await stubAudio(page);
  await page.goto("/ar/quran/112");
  await page.locator("[data-play-surah]").click();
  await expect(page.locator(".player")).toBeVisible();
  await page.goto("/ar/books/riyad-salihin#3");
  await expect(page.locator(".player")).toBeVisible();
  // Real clicks: they fail when the player lies over the button.
  await page.locator("[data-bottom] [data-next]").click();
  await expect(page).toHaveURL(/#4/);
  await text(page).locator("p[data-b]").nth(1).click();
  await page.locator("[data-do=mark]").click();
  await page.goto("/ar/books");
  await expect(page.locator("[data-marks] a").first()).toHaveAttribute("href", /riyad-salihin#4/);
});

test("the player's options close at the first press over a book, and the book stays where it was", async ({
  page,
}) => {
  await stubAudio(page);
  await page.goto("/ar/quran/112");
  await page.locator("[data-play-surah]").click();
  await expect(page.locator(".player")).toBeVisible();
  await page.goto("/ar/books/riyad-salihin#3");
  await expect(text(page).locator("p").first()).toBeVisible();
  await page.evaluate(() => scrollTo({ top: 300, behavior: "instant" }));
  const sheet = page.locator(".player-sheet");
  const close = {
    escape: () => page.keyboard.press("Escape"),
    button: () => sheet.locator(".sheet-head button").last().click(),
    back: () => page.evaluate(() => history.back()),
  };
  for (const way of ["escape", "button", "back"] as const) {
    await page.getByTestId("player-options").click();
    await expect(sheet).toBeFocused();
    // The arrows turn the book's pages, but not from behind the sheet.
    await page.keyboard.press("ArrowLeft");
    await close[way]();
    await expect(sheet, way).toBeHidden();
    await expect(page).toHaveURL(/riyad-salihin#3(\.|$)/);
    expect(await page.evaluate(() => scrollY), way).toBeGreaterThan(200);
  }
  // The full view, from the title.
  await page.locator(".player-read").click();
  await expect(page.locator(".np")).toBeVisible();
  await page.evaluate(() => history.back());
  await expect(page.locator(".np")).toBeHidden();
  await expect(page).toHaveURL(/riyad-salihin#3(\.|$)/);
  // And the book's own keys work again.
  await page.keyboard.press("ArrowLeft");
  await expect(page).toHaveURL(/#4/);
});

test("a paragraph is bookmarked and found again on the library's front page", async ({ page }) => {
  await page.goto("/ar/books/riyad-salihin#3");
  await text(page).locator("p[data-b]").nth(1).click();
  await page.locator("[data-do=mark]").click();
  await page.goto("/ar/books");
  await expect(page.locator("[data-marks] a").first()).toHaveAttribute("href", /riyad-salihin#3/);
  await expect(page.locator("[data-places] a").first()).toHaveAttribute("href", /riyad-salihin#3/);
});

test("the text size and the way of reading are kept", async ({ page }) => {
  await page.goto("/ar/books/bulugh-maram#2");
  await expect(text(page).locator("p").first()).toBeVisible();
  const size = () => text(page).evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  const before = await size();
  await page.locator("[data-top] [data-show=settings]").click();
  await page.locator('[data-zoom="1"]').click();
  await page.locator('[data-look="mode=pages"]').click();
  await page.locator("dialog[data-sheet=settings] [data-close]").click();
  expect(await size()).toBeGreaterThan(before);
  await page.reload();
  await expect(text(page).locator("p").first()).toBeVisible();
  expect(await size()).toBeGreaterThan(before);
  await expect(page.locator(".bk-part")).toHaveCount(1);
});

test("the library opens in every language, and its books in Arabic and English", async ({
  page,
  request,
}) => {
  await page.goto("/fr/books");
  await expect(page.locator("[data-find] input")).toBeVisible();
  await expect(page.locator(".bk-subject").first()).toHaveAttribute("href", /^\/en\/books\/subject\//);
  const res = await request.get("/en/books/riyad-salihin");
  expect(res.ok()).toBe(true);
  // An address made up from another language's, and one of a book that was taken out.
  for (const [from, to] of [
    ["/fr/books/riyad-salihin", "/en/books/riyad-salihin"],
    ["/fr/encyclopedia/zakah", "/en/encyclopedia/zakah"],
    ["/ar/books/hujjat-allah-baligha", "/ar/books/subject/usul"],
  ] as const) {
    await page.goto(from);
    await expect(page).toHaveURL(to);
  }
});

test("a book's title is worded the way people search for it", async ({ page }) => {
  await page.goto("/ar/books/riyad-salihin");
  await expect(page).toHaveTitle("كتاب رياض الصالحين للإمام النووي · كنوز المحراب");
  await page.goto("/ar/books/subject/hadith");
  await expect(page).toHaveTitle(/^كتب الحديث: /);
});
