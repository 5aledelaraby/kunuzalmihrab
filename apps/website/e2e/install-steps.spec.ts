import { expect, test, type Page } from "@playwright/test";

const MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/149 Version/11.1.1 Safari/605.1.15";
const DEVICES = [
  {
    name: "iPhone, Safari",
    device: "iphone",
    touch: 5,
    agent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1",
  },
  // The owner's own phone: Chrome on an iPhone with the desktop site asked for says it is a Mac.
  { name: "iPhone, Chrome that says it is a Mac", device: "iphone", touch: 5, agent: MAC },
  { name: "a real Mac", device: "computer", touch: 0, agent: MAC.replace("CriOS/149 ", "") },
  {
    name: "Android",
    device: "android",
    touch: 5,
    agent:
      "Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36",
  },
];

/** The devices whose steps can be seen. */
const seen = (page: Page) =>
  page
    .locator("main [data-ig-platform]:visible")
    .evaluateAll((all) => all.map((el) => (el as HTMLElement).dataset.igPlatform));

for (const d of DEVICES)
  test.describe(d.name, () => {
    test.use({ userAgent: d.agent });
    test(`the install steps are the ones for this device alone`, async ({ page }) => {
      await page.addInitScript(
        (n) => Object.defineProperty(navigator, "maxTouchPoints", { get: () => n }),
        d.touch,
      );
      await page.goto("/ar/khatma");
      await page.locator("main [data-install-guide] summary").click();
      expect(await seen(page)).toEqual([d.device]);

      if (d.device === "iphone") {
        // The sign of the Share button stands in the line that names it, not above it.
        const apart = await page.locator("main .ig-share-ic").evaluate((icon) => {
          const words = document.createRange();
          words.selectNodeContents(icon.nextSibling!);
          return Math.abs(words.getClientRects()[0]!.top - icon.getBoundingClientRect().top);
        });
        expect(apart).toBeLessThan(12);
      }

      // Another device's steps are one press away.
      const other = d.device === "android" ? "iphone" : "android";
      await page.locator(`main [data-ig-device="${other}"]`).click();
      expect(await seen(page)).toEqual([other]);
      await expect(page.locator(`main [data-ig-device="${other}"]`)).toHaveAttribute("aria-pressed", "true");

      await page.goto("/en/install");
      expect(await seen(page)).toEqual([d.device]);
    });
  });

test.describe("a browser that can install by itself", () => {
  test.use({ userAgent: DEVICES[3]!.agent });
  test("one button takes the place of the steps", async ({ page }) => {
    await page.goto("/ar/contact");
    await page.evaluate(() => {
      const e = new Event("beforeinstallprompt", { cancelable: true });
      Object.assign(e, {
        prompt: async () => void (document.title = "asked"),
        userChoice: Promise.resolve({ outcome: "dismissed" }),
      });
      dispatchEvent(e);
    });
    await page.locator("main [data-install-guide] summary").click();
    const steps = page.locator('main [data-ig-platform="android"]');
    await expect(steps.locator("ol")).toBeHidden();
    await steps.locator("[data-install-now]").click();
    await expect(page).toHaveTitle("asked");
    await expect(steps.locator("ol")).toBeVisible();
  });
});
