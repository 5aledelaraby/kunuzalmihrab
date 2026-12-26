import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("sharing the surah twice keeps the button's icon and says the link was copied", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => undefined } });
  });
  await page.goto("/ar/quran/112");
  const share = page.locator("[data-share-surah]");
  await share.click();
  await expect(share.locator("[role=status]")).toBeVisible();
  await share.click();
  await expect(share.locator("[role=status]")).toHaveCount(0);
  await expect(share.locator("svg *").first()).toBeAttached();
  await expect(share).toHaveAttribute("title", "مشاركة السورة");
});

test("the verse of the day stays in the reader's language", async ({ page }) => {
  await page.route("**/qf/verses/by_key/**", (r) =>
    r.fulfill({
      json: { verse: { translations: [{ text: "Le sens en français.<sup foot_note=1>1</sup>" }] } },
    }),
  );
  await page.goto("/fr/quran");
  await expect(page.locator("[data-daily-tafsir]")).toHaveText("Le sens en français.");
  await expect(page.locator("[data-daily-ref]")).toHaveAttribute("href", /^\/fr\/quran\/\d+#v\d+-\d+$/);
});

test("the video maker opens on the ayah in the address, and on a real one when that does not exist", async ({
  page,
}) => {
  await page.goto("/ar/media?s=112&a=2");
  await expect(page.locator("select[data-surah]")).toHaveValue("112");
  await expect(page.locator("[data-from]")).toHaveValue("2");
  await expect(page.locator("[data-to]")).toHaveValue("2");
  await page.goto("/ar/media?s=999&a=999");
  await expect(page.locator("select[data-surah]")).toHaveValue("1");
  await expect(page.locator("[data-from]")).toHaveValue("1");
});

test("closing a panel, by its button or by Back, leaves the page as it was", async ({ page }) => {
  await page.goto("/ar/contact");
  const words = page.locator("textarea");
  await words.fill("كلام لم يُرسل بعد");
  const sheet = page.locator("[data-site-settings] [role=dialog]");
  for (const close of [
    () => page.keyboard.press("Escape"),
    () => page.goBack({ waitUntil: "commit" }),
    () => sheet.locator(".sheet-close").click(),
  ]) {
    await page.locator("header [data-open-site-settings]").click();
    await expect(sheet).toBeVisible();
    await close();
    await expect(sheet).toBeHidden();
    // Long enough for a page to be fetched and put in, if one were asked for.
    await page.waitForTimeout(700);
    await expect(words).toHaveValue("كلام لم يُرسل بعد");
    await expect(page).toHaveURL(/\/ar\/contact$/);
  }
});

test("the ayah menu leads to the ayah's page of the mushaf and to its juz", async ({ page, request }) => {
  for (const [locale, mushaf] of [
    ["ar", "ar"],
    ["fr", "en"],
  ]) {
    const address = `/${locale}/quran/112`;
    // No half-made address (…/__PAGE__) in the page for a search engine to follow.
    expect(await (await request.get(address)).text()).not.toMatch(/\/__[A-Z]+__/);
    await page.goto(address);
    await page.locator("#v112-3 details.ab-more > summary").click();
    const menu = page.locator("#v112-3 .ab-menu");
    await expect(menu.locator(`a[href="/${mushaf}/quran/page/604#v112-3"]`)).toBeVisible();
    await expect(menu.locator(`a[href="/${locale}/quran/juz/30"]`)).toBeVisible();
    await expect(menu.locator("a:not([href])")).toHaveCount(0);
  }
});

test("the ayah menu opens where the whole of it can be seen and tapped", async ({ page }) => {
  await page.goto("/ar/quran/112");
  const dots = page.locator("#v112-3 details.ab-more > summary");
  const menu = page.locator("#v112-3 .ab-menu");
  for (const height of [844, 560]) {
    await page.setViewportSize({ width: 390, height });
    // The «⋯» button just above the tab bar.
    await dots.evaluate((el) =>
      window.scrollBy(0, el.getBoundingClientRect().bottom - (window.innerHeight - 90)),
    );
    await dots.click();
    await expect
      .poll(async () =>
        menu.evaluate((el) => {
          const box = el.getBoundingClientRect();
          const tabs = document.querySelector(".tabbar")!.getBoundingClientRect();
          const bar = document.querySelector("[data-reader-bar]")!.getBoundingClientRect();
          return box.height > 200 && box.top >= bar.bottom && box.bottom <= tabs.top;
        }),
      )
      .toBe(true);
    await menu.getByRole("link").last().click({ trial: true });
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(dots).toBeFocused();
  }
});

test("the translations open inside the reading settings, and closing these gives the whole page back", async ({
  page,
}) => {
  await page.goto("/en/quran");
  await page.locator('a[href="/en/quran/112"]').first().click();
  await expect(page).toHaveURL(/\/en\/quran\/112$/);
  const sheet = page.locator("[data-settings] > .qc-pop");
  await page.locator("[data-open-settings]").click();
  await expect(sheet).toBeVisible();
  const list = page.locator("[data-qc-translations]");
  await list.locator("summary").click();
  // Nothing lies over the list: a tap in it reaches it.
  const box = list.locator(".qc-pop");
  await expect(box).toBeVisible();
  await box.click({ position: { x: 12, y: 12 } });
  await expect(list).toHaveAttribute("open", "");
  await sheet.locator(":scope > .sheet-close").click();
  await expect(sheet).toBeHidden();
  await expect(page.locator("html")).not.toHaveClass(/sheet-open/);
  // The next Back leaves the surah.
  await page.waitForTimeout(400);
  await page.goBack();
  await expect(page).toHaveURL(/\/en\/quran$/);
  await expect(page.locator("h1")).toHaveText("The Holy Quran");
});

for (const theme of ["light", "sepia", "dark"])
  test(`the panels of a surah page can be read when open (${theme})`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem("kunuz:v1:theme2", JSON.stringify(t)), theme);
    await page.goto("/ar/quran/112");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    for (const [open, panel] of [
      ["[data-memo] > summary", "[data-memo] > .qc-pop"],
      ["[data-recitation-picker] > summary", "[data-recitation-picker] > .qc-pop"],
      ["[data-open-settings]", "[data-settings] > .qc-pop"],
      ["[data-surah-nav] > summary", "[data-surah-nav] > .qc-pop"],
      ["header .lang-pick > summary", "header .lang-pick > .qc-pop"],
      ["#v112-1 details.ab-more > summary", "#v112-1 .ab-menu"],
    ]) {
      await page.locator(open!).click();
      await expect(page.locator(panel!)).toBeVisible();
      const found = await new AxeBuilder({ page }).include(panel!).withRules(["color-contrast"]).analyze();
      expect(found.violations.flatMap((v) => v.nodes.map((n) => `${panel} ${n.html.slice(0, 120)}`))).toEqual(
        [],
      );
      await page.keyboard.press("Escape");
      await expect(page.locator(panel!)).toBeHidden();
    }
  });

test("the settings have three looks: white is the default, and «auto» keeps the reading colours for the Quran", async ({
  page,
}) => {
  await page.goto("/ar/khatma");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator("[data-open-site-settings]:visible").first().click();
  const looks = page.locator("details[data-site-settings] [data-set-theme]");
  await expect(looks).toHaveText(["تلقائي", "فاتح", "داكن"]);
  await expect(looks.nth(1)).toHaveAttribute("aria-pressed", "true");
  // The Quran's pages are white as the others, until «auto» is chosen.
  await page.goto("/ar/quran/112");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.goto("/ar/khatma");
  await page.locator("[data-open-site-settings]:visible").first().click();
  await looks.first().click();
  await expect(looks.first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.goto("/ar/quran/112");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "sepia");
});
