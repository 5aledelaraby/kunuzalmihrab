import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
const on = JSON.parse(readFileSync("on.json", "utf8")) as string[];
const shot = (n: string, p: string) => `/tmp/out/${p}-${n}.jpg`;
test.beforeEach(async ({ page }, info) => {
  await page.addInitScript(() => localStorage.setItem("kunuz:v1:tour", JSON.stringify({ off: true })));
  page.on("pageerror", (e) => console.log("ERR", info.project.name, info.title, String(e).slice(0, 200)));
});
test("the player plays, goes on from page to page, and stops", async ({ page }, info) => {
  await page.goto("/ar/quran/93");
  await page.locator("[data-play-surah]").first().click();
  const player = page.locator(".player");
  await expect(player).toHaveAttribute("data-status", "playing", { timeout: 25000 });
  const at = () => page.locator("audio").first().evaluate((a: HTMLAudioElement) => a.currentTime);
  const t0 = await at();
  await expect.poll(at, { timeout: 15000 }).toBeGreaterThan(t0 + 1.5);
  await page.locator("header .brand").click();
  await expect(page).toHaveURL(/\/ar$/);
  await expect(player).toHaveAttribute("data-status", "playing");
  const t1 = await at();
  await expect.poll(at, { timeout: 15000 }).toBeGreaterThan(t1 + 1.5);
  await page.screenshot({ path: shot("player-home", info.project.name), type: "jpeg", quality: 80 });
  await page.getByTestId("player-toggle").click();
  await expect(player).toHaveAttribute("data-status", "paused");
});
if (on.includes("account"))
  test("the account is one line", async ({ page }, info) => {
    await page.goto("/ar/khatma");
    await page.locator("[data-open-site-settings]:visible").first().click();
    const row = page.locator("details[data-site-settings] [data-qid]");
    await expect(row).toBeVisible({ timeout: 15000 });
    await row.scrollIntoViewIfNeeded();
    expect((await row.boundingBox())!.height).toBeLessThan(80);
    await page.screenshot({ path: shot("account", info.project.name), type: "jpeg", quality: 80 });
    await row.locator("summary").click();
    await expect(row.locator("[data-qid-in]")).toBeVisible();
  });
if (on.includes("looks"))
  test("three looks", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("kunuz:v1:theme2", JSON.stringify("sepia")));
    await page.goto("/ar/khatma");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.locator("[data-open-site-settings]:visible").first().click();
    await expect(page.locator("details[data-site-settings] [data-set-theme]")).toHaveText(["تلقائي", "فاتح", "داكن"]);
    await page.goto("/ar/quran/112");
    await expect(page.locator("html")).not.toHaveAttribute("data-theme");
  });
if (on.includes("continue"))
  test("continue reading, round after round", async ({ page }, info) => {
    const key = () => page.evaluate(() => JSON.parse(localStorage.getItem("kunuz:v1:last-read") ?? "null")?.key);
    await page.goto("/ar");
    await expect(page.locator("[data-hero-read]")).toHaveText("ابدأ القراءة");
    await page.locator("[data-hero-read]").click();
    await page.waitForURL(/quran$/);
    await page.locator('a[href="/ar/quran/18"]').first().click();
    await page.waitForURL(/quran\/18$/);
    await page.evaluate(() => document.fonts.ready);
    await expect(async () => {
      await page.locator('[data-verse="18:24"]').evaluate((el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY - 120, behavior: "instant" }));
      await page.waitForTimeout(800);
      expect(await key()).toBe("18:24");
    }).toPass({ timeout: 15000 });
    for (let i = 0; i < 4; i++) {
      await page.locator("header .brand").click();
      const b = page.locator("[data-hero-read]");
      await expect(b).toHaveText("كمّل القراءة · الكهف ٢٤", { timeout: 15000 });
      await b.click();
      await expect(page).toHaveURL(/\/ar\/quran\/18#v18-24$/, { timeout: 15000 });
      await page.waitForTimeout(3500);
      const top = await page.locator('[data-verse="18:24"]').evaluate((el) => Math.round(el.getBoundingClientRect().top));
      console.log("M ", info.project.name, "round", i + 1, "top", top, await key());
      expect(top).toBeGreaterThan(0);
      expect(top).toBeLessThan(150);
      expect(await key()).toBe("18:24");
    }
  });
if (on.includes("continue"))
  test("the listening button too, inside one visit", async ({ page }) => {
    await page.goto("/ar");
    await expect(page.locator("[data-hero-play]")).toHaveText(/استمع الآن/);
    await page.locator("[data-hero-read]").click();
    await page.waitForURL(/quran$/);
    await page.locator('a[href="/ar/quran/93"]').first().click();
    await page.waitForURL(/quran\/93$/);
    await page.locator("[data-play-surah]").first().click();
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing", { timeout: 25000 });
    await page.waitForTimeout(6000);
    await page.locator("header .brand").click();
    await expect(page).toHaveURL(/\/ar$/);
    await expect(page.locator("[data-hero-play]")).toHaveText(/كمّل الاستماع · الضحى/, { timeout: 15000 });
    await expect(page.locator(".player")).toHaveAttribute("data-status", "playing");
  });
if (on.includes("font"))
  test("the lighter font", async ({ page }, info) => {
    await page.goto("/ar/hadith");
    await page.evaluate(() => document.fonts.ready);
    const got = await page.evaluate(() => performance.getEntriesByType("resource").filter((r) => /woff2/.test(r.name)).map((r) => r.name.split("/").pop()!));
    expect(got.filter((f) => f.startsWith("plex-arabic-")).length).toBe(2);
    expect(got.filter((f) => f.startsWith("ibm-plex-sans-arabic-arabic"))).toEqual([]);
    await page.screenshot({ path: shot("font", info.project.name), type: "jpeg", quality: 80 });
  });
