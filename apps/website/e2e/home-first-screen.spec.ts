/** The opening keeps one main action, then the section shortcuts and the ayah of the day. */
import { expect, test } from "@playwright/test";

test("the home page has one main action, compact section shortcuts and the ayah of the day", async ({
  page,
}) => {
  await page.goto("/ar");
  await expect(page.locator("main h1")).toHaveText("كنوز المحراب");
  await expect(page.locator("main .hear")).toHaveText("اسمع واقرأ");
  const primary = page.locator('[data-home-sections="primary"] a');
  await expect(primary).toHaveText([
    "مواقيت الصلاة",
    "الأذكار",
    "الأحاديث",
    "الكتب والموسوعة",
    "القرآن الكريم",
    "القبلة",
    "القرّاء",
    "إذاعة القرآن",
    "أسماء الله الحسنى",
    "التاريخ الهجري",
    "الحفظ والتسميع",
    "تعليم التجويد",
  ]);
  await expect(primary.filter({ hasText: "القبلة" })).toHaveAttribute("href", "/ar/qibla");
  const extra = page.locator('[data-home-sections="extra"]');
  await expect(extra).toBeHidden();
  const toggle = page.locator("main summary", { hasText: "المزيد" });
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(extra).toBeVisible();
  await expect(extra.locator('a[href="/ar/books"]')).toBeVisible();
  await expect(extra.locator('a[href="/ar/tajweed/practice"]')).toBeVisible();
  const links = await page
    .locator("[data-home-sections] a")
    .evaluateAll((items) => items.map((item) => item.getAttribute("href")));
  expect(links).toHaveLength(32);
  expect(new Set(links).size).toBe(links.length);
  await page.keyboard.press("Enter");
  await expect(extra).toBeHidden();
  await expect(page.locator("[data-daily-text]")).not.toBeEmpty();
  await page.locator("main a", { hasText: "كل الأقسام" }).click();
  await expect(page).toHaveURL(/\/ar\/explore$/);
});

test("the home page is white in the light look, and keeps the emerald ground in the dark one", async ({
  page,
}) => {
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const ground = () =>
    page.evaluate(() => ({
      body: getComputedStyle(document.body).backgroundColor,
      disc: getComputedStyle(document.querySelector("[data-home-sections] .disc")!).backgroundImage,
    }));
  // White under everything, and the emerald the page used to be is behind each icon.
  expect((await ground()).body).toBe("rgb(255, 255, 255)");
  expect((await ground()).disc).toContain("linear-gradient");
  await page.evaluate(() => localStorage.setItem("kunuz:v1:theme2", '"dark"'));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  // The dark look is the emerald ground itself, so the circles have nothing to add.
  expect((await ground()).disc).toBe("none");
});

test("only the picture that fits the screen is fetched, and the page stays light", async ({ page }) => {
  const pictures: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "image") pictures.push(new URL(r.url()).pathname);
  });
  await page.goto("/ar", { waitUntil: "load" });
  expect(pictures.filter((p) => p.includes("hero-"))).toHaveLength(1);
});

for (const [lang, side] of [
  ["ar", "rtl"],
  ["en", "ltr"],
] as const)
  test(`nothing goes past the sides of the screen, small phones too (${lang})`, async ({ page }) => {
    for (const width of [320, 402, 700, 1366]) {
      await page.setViewportSize({ width, height: 700 });
      await page.goto(`/${lang}`, { waitUntil: "domcontentloaded" });
      await expect(page.locator("html")).toHaveAttribute("dir", side);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(0);
      const edges = await page.locator(".site-header .bar").evaluate((bar) => {
        const seen = [...bar.querySelectorAll("a, summary, .actions > button")]
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 0);
        return [Math.min(...seen.map((r) => r.left)), innerWidth - Math.max(...seen.map((r) => r.right))];
      });
      expect(Math.min(...edges), `header at ${width}`).toBeGreaterThanOrEqual(0);
    }
  });

test("without internet the button says so, unless its page is kept on the device", async ({
  page,
  context,
}) => {
  await page.goto("/ar");
  const hear = page.locator(".hear");
  await expect(hear).toHaveText("اسمع واقرأ");
  await context.setOffline(true);
  await expect(hear).toHaveText("لا يوجد إنترنت");
  await expect(hear).toHaveAttribute("data-state", "none");
  await context.setOffline(false);
  await expect(hear).toHaveText("اسمع واقرأ");
});

test("the ayah of the day comes with the Quran page, in the same words as its file", async ({
  page,
  request,
}) => {
  // The file is held back: the words can only be the page's own.
  let open = () => {};
  const held = new Promise<void>((done) => (open = done));
  await page.route("**/data/daily/*.json", async (route) => {
    await held;
    await route.continue();
  });
  const asked = page.waitForRequest("**/data/daily/*.json");
  await page.goto("/ar/quran", { waitUntil: "commit" });
  const file = (await (await request.get((await asked).url())).json()) as { text: string };
  await expect(page.locator("[data-daily-text]")).toHaveText(file.text);
  open();
  await expect(page.locator("[data-daily-play]")).toHaveAttribute("data-play-ayah", /^\d+:\d+$/);
  await expect(page.locator("[data-daily-text]")).toHaveText(file.text);
});
