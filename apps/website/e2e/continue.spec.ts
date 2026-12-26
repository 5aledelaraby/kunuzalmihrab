/** The home page's one button: someone who has been here before finds his place on it, and it plays from there. */
import { expect, test, type Page } from "@playwright/test";

const read = (page: Page) => page.locator("[data-hear]");
const heroHeight = (page: Page) => page.locator(".hero").evaluate((el) => el.getBoundingClientRect().height);

function save(page: Page, saved: Record<string, unknown>) {
  return page.addInitScript((all) => {
    for (const [key, value] of Object.entries(all))
      localStorage.setItem(`kunuz:v1:${key}`, JSON.stringify(value));
  }, saved);
}

const place = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("kunuz:v1:last-read") ?? "null")?.key as string);

/** Puts an ayah where the eye reads. Again while the page still settles (the Quran font comes in). */
async function stopAt(page: Page, key: string) {
  await page.evaluate(() => document.fonts.ready);
  await expect(async () => {
    await page.locator(`[data-verse="${key}"]`).evaluate((el) => {
      scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight * 0.21, behavior: "instant" });
    });
    await expect.poll(() => place(page), { timeout: 1000 }).toBe(key);
  }).toPass({ timeout: 15_000 });
}

test("the first visit has the usual words, and a place left in a surah comes back on the button", async ({
  page,
}) => {
  await page.goto("/ar");
  await expect(read(page)).toHaveText("اسمع واقرأ");
  await expect(read(page)).toHaveAttribute("href", "/ar/quran#listen");
  const before = await heroHeight(page);

  await page.goto("/ar/quran/18");
  await stopAt(page, "18:24");

  await page.goto("/ar");
  await expect(read(page)).toHaveText("كمّل: الكهف ٢٤");
  // The page under the buttons stays where it was.
  expect(Math.abs((await heroHeight(page)) - before)).toBeLessThanOrEqual(4);
  await read(page).click();
  await expect(page).toHaveURL(/\/ar\/quran\/18#v18-24$/, { timeout: 15_000 });
  await expect(page.locator('[data-verse="18:24"]')).toBeInViewport();
});

test("the saved place is the ayah being read, also after a small move up or down", async ({ page }) => {
  await page.goto("/ar/quran/18");
  await stopAt(page, "18:24");
  // The next ayah comes in from below, then this one goes back to its place.
  for (const by of [120, -120, -160, 160]) {
    await page.evaluate((y) => scrollBy({ top: y, behavior: "instant" }), by);
    await page.waitForTimeout(150);
  }
  await expect.poll(() => place(page)).toBe("18:24");
});

test("coming back to the ayah again and again never moves the place", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 553 });
  // Without the sound: a recitation that plays moves the place on by itself.
  await page.route(/\.mp3(\?|$)/, (r) => r.abort());
  await save(page, {
    tour: { off: true },
    "last-read": { key: "18:24", url: "/ar/quran/18#v18-24", at: 1 },
  });
  for (let i = 0; i < 3; i++) {
    await (i === 0 ? page.goto("/ar") : page.locator("header .brand").click());
    await expect(read(page)).toHaveText("كمّل: الكهف ٢٤");
    await read(page).click();
    await expect(page).toHaveURL(/\/ar\/quran\/18#v18-24$/, { timeout: 15_000 });
    await page.waitForTimeout(3500);
    const top = await page.locator('[data-verse="18:24"]').evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBeGreaterThan(0);
    expect(top).toBeLessThan(150);
    expect(await place(page)).toBe("18:24");
  }
});

/** What was heard and what was read: the button takes the newest of the two. */
for (const [name, heardAt, words, href] of [
  ["read", 1, "Continue · Al-Kahf 24", "/en/quran/18#v18-24"],
  ["heard", 3, "Continue · Ad-Duhaa", "/en/quran/93"],
] as const)
  test(`the button takes the newest place, in the page's language (${name})`, async ({ page }) => {
    await save(page, {
      "last-read": { key: "18:24", url: "/ar/quran/18#v18-24", at: 2 },
      player: { recitationId: 1, surahs: [93], index: 0, time: 3 },
      "recent-audio": [{ recitationId: 1, surah: 93, at: heardAt }],
    });
    await page.goto("/en");
    await expect(read(page)).toHaveText(words);
    await expect(read(page)).toHaveAttribute("href", href);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(
      0,
    );
  });

/** Stands in for the player: notes what the page asks it to play. */
const listen = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { asked: unknown[] };
    w.asked = [];
    window.addEventListener("kunuz:play-ayah", (e) => w.asked.push((e as CustomEvent).detail));
  });
const asked = (page: Page) => page.evaluate(() => (window as unknown as { asked: unknown[] }).asked);

test("one press plays from the place and opens the surah there", async ({ page }) => {
  await listen(page);
  await save(page, { tour: { off: true }, "last-read": { key: "18:24", url: "/ar/quran/18#v18-24", at: 1 } });
  await page.goto("/ar");
  await page.waitForLoadState("networkidle");
  await read(page).click();
  await expect(page).toHaveURL(/\/ar\/quran\/18#v18-24$/, { timeout: 15_000 });
  expect(await asked(page)).toEqual([{ surah: 18, ayah: 24 }]);
  await expect(page.locator(".player")).toContainText("الكهف");
});

test("the first time, the surah that is picked plays as its page opens; the list alone only opens", async ({
  page,
}) => {
  await listen(page);
  await page.goto("/ar");
  await read(page).click();
  await expect(page).toHaveURL(/\/ar\/quran#listen$/);
  await page.locator('#surah-list a[href$="/quran/36"]').click();
  await expect(page).toHaveURL(/\/ar\/quran\/36$/);
  expect(await asked(page)).toEqual([{ surah: 36, ayah: 1 }]);

  await page.goto("/ar/quran");
  await page.locator('#surah-list a[href$="/quran/36"]').click();
  await expect(page).toHaveURL(/\/ar\/quran\/36$/);
  expect(await asked(page)).toEqual([]);
});

test("a saved place that is not one changes nothing", async ({ page }) => {
  await save(page, { "last-read": { key: "999:1", url: "https://example.com/", at: 1 }, player: null });
  await page.goto("/ar");
  await expect(read(page)).toHaveText("اسمع واقرأ");
  await expect(read(page)).toHaveAttribute("href", "/ar/quran#listen");
});

test("coming back to the home page inside a visit brings the newest place", async ({ page }) => {
  await save(page, { "last-read": { key: "2:255", url: "/ar/quran/2#v2-255", at: 1 } });
  await page.goto("/ar/khatma");
  await page.locator("header .brand").click();
  await expect(page).toHaveURL(/\/ar$/);
  await expect(read(page)).toHaveText("كمّل: البقرة ٢٥٥");
});
