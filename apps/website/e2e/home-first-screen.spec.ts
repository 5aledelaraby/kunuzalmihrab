/** The opening keeps one main action, then the six groups and their branches. */
import { expect, test } from "@playwright/test";

const GROUPS = ["listen", "understand", "memorise", "worship", "encyclopedia", "library"];

test("the home page has one main action and the six groups under it", async ({ page }) => {
  await page.goto("/ar");
  await expect(page.locator("main h1")).toHaveText("كنوز المحراب");
  await expect(page.locator("main .hear")).toHaveText("اسمع واقرأ");
  await expect(page.locator("[data-cluster]")).toHaveCount(GROUPS.length);
  // Each group's circle carries a picture of its own, and no two groups share one.
  const hubs = await page
    .locator("[data-cluster] .hub-disc img")
    .evaluateAll((items) => items.map((item) => item.getAttribute("src")));
  expect(hubs).toHaveLength(GROUPS.length);
  expect(new Set(hubs).size).toBe(GROUPS.length);
  for (const id of GROUPS) {
    await expect(page.locator(`[data-cluster="${id}"] .hub-disc img`)).toHaveAttribute(
      "src",
      `/icons/s/group-${id}.webp`,
    );
  }
  // Every branch is a real link, and the open group is the first one.
  await expect(page.locator("[data-cluster] a.branch")).not.toHaveCount(0);
  await expect(page.locator("[data-cluster]").first()).toHaveAttribute("data-open", "");
  await page.locator("main a", { hasText: "كل الأقسام" }).click();
  await expect(page).toHaveURL(/\/ar\/explore$/);
});

test("the home page is white in the light look, and emerald in the dark one", async ({ page }) => {
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const ground = () =>
    page.evaluate(() => {
      const s = getComputedStyle(document.body);
      return { color: s.backgroundColor, image: s.backgroundImage };
    });
  const light = await ground();
  expect(light.color).toBe("rgb(250, 251, 250)");
  expect(light.image).toBe("none");
  await page.evaluate(() => localStorage.setItem("kunuz:v1:theme2", '"dark"'));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  // The dark look is the emerald ground itself.
  expect((await ground()).image).toContain("linear-gradient");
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
