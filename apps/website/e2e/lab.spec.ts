import { test, type Page } from "@playwright/test";

test.use({ viewport: { width: 402, height: 800 }, deviceScaleFactor: 1.5 });
const wait = (page: Page, ms = 700) => page.waitForTimeout(ms);
const shot = async (page: Page, name: string, full = false) => {
  await wait(page);
  await page.screenshot({ path: `shots/${name}.jpg`, type: "jpeg", quality: 70, fullPage: full });
};
const errors: string[] = [];
test.beforeEach(({ page }) => {
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") console.log("CONSOLE", page.url(), m.text().slice(0, 300));
  });
  page.on("pageerror", (e) => console.log("PAGEERROR", page.url(), e.message));
  void errors;
});

test("front", async ({ page }) => {
  await page.goto("/ar/books");
  await shot(page, "01-front", true);
  await page.locator("[data-find] input").fill("ابن القيم");
  await shot(page, "02-front-find");
  await page.goto("/fr/books");
  await shot(page, "03-front-fr", true);
});
test("lists", async ({ page }) => {
  await page.goto("/ar/books/subject/tafsir");
  await shot(page, "04-subject");
  await page.goto("/ar/books/authors");
  await shot(page, "05-authors");
  await page.goto("/ar/books/search?q=" + encodeURIComponent("إنما الأعمال بالنيات"));
  await wait(page, 2500);
  await shot(page, "06-search", true);
  await page.goto("/ar/books/search?phrase=1&q=" + encodeURIComponent("من حسن إسلام المرء"));
  await wait(page, 2500);
  await shot(page, "07-search-phrase", true);
});
test("book", async ({ page }) => {
  await page.goto("/ar/books/riyad-salihin");
  await shot(page, "08-book", true);
  await page.locator("[data-start]").click();
  await shot(page, "09-reader");
  await page.evaluate(() => scrollBy(0, 900));
  await shot(page, "10-reader-down");
  await page.evaluate(() => scrollBy(0, -120));
  await wait(page);
  await page.locator("[data-text] p[data-b]").nth(8).click();
  await shot(page, "11-actions");
  await page.locator("[data-do=mark]").click();
  await page.locator("[data-top] [data-show=contents]").last().click();
  await shot(page, "12-contents");
  await page.locator("[data-tab=marks]").click();
  await shot(page, "13-marks");
  await page.locator("[data-tab=goto]").click();
  await shot(page, "14-goto");
  await page.locator("dialog[open] [data-close]").click();
  await page.locator("[data-top] [data-show=settings]").click();
  await shot(page, "15-settings");
  await page.locator('[data-look="font=naskh"]').click();
  await page.locator('[data-look="mode=pages"]').click();
  await page.locator("dialog[open] [data-close]").click();
  await shot(page, "16-naskh-pages");
  await page.locator("[data-top] [data-show=search]").click();
  await page.locator("[data-q]").fill("الصبر");
  await wait(page, 1800);
  await shot(page, "17-search-in-book");
  await page.locator(".bk-hit").first().click();
  await shot(page, "18-hit");
});
test("verse and tafsir", async ({ page }) => {
  await page.goto("/ar/books/ajurrumiyya");
  await shot(page, "19-ajurrumiyya", true);
  await page.goto("/ar/books/nuniyya#3");
  await shot(page, "20-verse");
  await page.goto("/ar/books/tafsir-ibn-kathir#40");
  await shot(page, "21-tafsir");
  await page.locator("[data-top] [data-show=contents]").last().click();
  await shot(page, "22-tafsir-contents");
  await page.goto("/en/books/riyad-salihin");
  await shot(page, "23-book-en", true);
  await page.locator("[data-start]").click();
  await shot(page, "24-reader-en");
});
test("dark", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("kunuz:v1:theme2", '"dark"'));
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/ar/books");
  await shot(page, "25-front-dark");
  await page.goto("/ar/books/ihya#30");
  await shot(page, "26-reader-dark");
  await page.goto("/ar/books/ihya");
  await shot(page, "27-book-dark");
});
test("wide", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto("/ar/books");
  await shot(page, "28-front-wide");
  await page.goto("/ar/books/sirat-ibn-hisham");
  await shot(page, "29-book-wide");
  await page.goto("/ar/books/sirat-ibn-hisham#20");
  await shot(page, "30-reader-wide");
});

test("encyclopedia", async ({ page }) => {
  await page.goto("/ar/encyclopedia");
  await shot(page, "40-enc", true);
  await page.locator("[data-en-find]").fill("الصيام");
  await shot(page, "41-enc-find");
  await page.goto("/ar/encyclopedia");
  await page.locator("details.en-group summary").nth(1).scrollIntoViewIfNeeded();
  await page.locator("details.en-group summary").nth(1).click();
  await shot(page, "50-enc-group");
  await page.goto("/ar/quran/112");
  await page.locator("#surah-tafsir").scrollIntoViewIfNeeded();
  await shot(page, "51-surah-books");
  await page.goto("/en/encyclopedia");
  await shot(page, "42-enc-en");
  for (const [i, s] of ["zakah", "tawhid", "badr", "sabr", "musa", "naskh"].entries()) {
    const r = await page.goto(`/ar/encyclopedia/${s}`);
    console.log("TOPIC", s, r?.status());
    await shot(page, `43-${i}-${s}`, true);
  }
  await page.goto("/en/encyclopedia/zakah");
  await shot(page, "44-topic-en", true);
  await page.goto("/ar/encyclopedia/tafsir");
  await page.locator("details[data-en-topic] summary").nth(1).click();
  await shot(page, "45-tafsir");
});
test("encyclopedia dark", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("kunuz:v1:theme2", '"dark"'));
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/ar/encyclopedia");
  await shot(page, "48-enc-dark", true);
  await page.goto("/ar/search");
  await page.locator("#sq").fill("الزكاة");
  await shot(page, "49-site-search");
});
test.describe("encyclopedia wide", () => {
  test.use({ viewport: { width: 1280, height: 850 }, deviceScaleFactor: 1 });
  test("wide", async ({ page }) => {
    await page.goto("/ar/encyclopedia");
    await shot(page, "46-enc-wide", true);
    await page.addInitScript(() => localStorage.setItem("kunuz:v1:theme2", '"dark"'));
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/ar/encyclopedia/zakah");
    await shot(page, "47-topic-dark");
  });
});

test("great books", async ({ page }) => {
  test.setTimeout(120000);
  for (const [i, s] of ["majma-zawaid", "kamil-tarikh", "nur-yaqin"].entries()) {
    const r = await page.goto(`/ar/books/${s}`);
    console.log("BOOK", s, r?.status());
    await shot(page, `60-${i}-${s}`, true);
  }
  for (const [i, s] of ["nur-yaqin#12", "tahdhib-kamal#500", "lisan-arab#40", "kawkab-munir#30", "durr-masun#3", "mabsut-sarakhsi#3", "irshad-aql-salim#5", "sayd-khatir#9", "radd-muhtar#900", "ayn#20"].entries()) {
    const t = Date.now();
    await page.goto("/ar/books");
    await page.goto(`/ar/books/${s}`);
    await page.locator("[data-text] [data-b]").first().waitFor();
    console.log("READER", s, Date.now() - t, "ms");
    await shot(page, `61-${i}-${s.split("#")[0]}`);
  }
  await page.locator("[data-top] [data-show=contents]").last().click();
  await shot(page, "62-contents");
  for (const [i, q] of ["الحياء من الإيمان", "حكم المسح على الخفين", "عمر بن عبد العزيز"].entries()) {
    const t = Date.now();
    await page.goto("/ar/books/search?q=" + encodeURIComponent(q));
    await page.locator(".bk-hit").first().waitFor({ timeout: 30000 });
    console.log("SEARCH", q, Date.now() - t, "ms", await page.locator("[data-count]").textContent());
    await wait(page, 2500);
    await shot(page, `63-${i}-search`);
  }
  console.log("CHIPS", (await page.locator("[data-books] button").allTextContents()).join(" | "));
});
