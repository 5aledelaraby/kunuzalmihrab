/** The reminder before Fajr on the prayer page (lib/fajr-reminder.ts); the browser's push service is a stand-in. */
import { expect, test, type Page } from "@playwright/test";
import { choose } from "./helpers";

type Sent = { lang: string; times: number[]; endpoint: string };

/** A browser with notifications, whose visitor answers `permission`; gives back what the server was sent. */
async function browser(page: Page, permission: NotificationPermission = "granted", status = 200) {
  const sent: Sent[] = [];
  await page.addInitScript((answer) => {
    const asked = () => sessionStorage.getItem("asked") === "1";
    class Notification {
      static get permission() {
        return asked() ? answer : "default";
      }
      static requestPermission() {
        sessionStorage.setItem("asked", "1");
        return Promise.resolve(answer);
      }
    }
    const sub = {
      toJSON: () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/x", keys: { p256dh: "p", auth: "a" } }),
      unsubscribe: () => Promise.resolve(sessionStorage.removeItem("sub")),
    };
    const pushManager = {
      getSubscription: () => Promise.resolve(sessionStorage.getItem("sub") ? sub : null),
      subscribe: () => Promise.resolve((sessionStorage.setItem("sub", "1"), sub)),
    };
    const ready = Promise.resolve({ pushManager });
    Object.assign(window, { Notification, PushManager: class {} });
    // On an iPhone: opened from the Home Screen, the only place where notifications exist.
    Object.defineProperty(navigator, "standalone", { get: () => true, configurable: true });
    const target = navigator.serviceWorker ?? new EventTarget();
    Object.defineProperty(target, "ready", { get: () => ready });
    Object.defineProperty(navigator, "serviceWorker", { get: () => target, configurable: true });
  }, permission);
  await page.route("**/push/key", (r) => r.fulfill({ json: { key: "BAAA" } }));
  await page.route("**/push/subscription", (r) => {
    sent.push(r.request().postDataJSON() as Sent);
    return r.fulfill({ status, json: {} });
  });
  return sent;
}
const place = (page: Page, more: object = {}) =>
  page.addInitScript(
    (p) => {
      if (!localStorage.getItem("kunuz:v1:prayer"))
        localStorage.setItem("kunuz:v1:prayer", JSON.stringify(p));
    },
    { lat: 30.0444, lon: 31.2357, label: "القاهرة، مصر", precise: false, method: "Egyptian", ...more },
  );
const toggle = (page: Page) => page.getByRole("switch");

test.describe("the reminder before Fajr", () => {
  test("asks only after a press, then sends the times of the page less a quarter of an hour", async ({
    page,
  }) => {
    const sent = await browser(page);
    await place(page);
    await page.goto("/ar/prayer");
    await expect(toggle(page)).not.toBeChecked();
    // One line of a card, not a screenful.
    expect((await page.locator("[data-remind]").boundingBox())!.height).toBeLessThan(160);
    expect(await page.evaluate(() => Notification.permission)).toBe("default");
    expect(sent).toHaveLength(0);
    await toggle(page).click();
    await expect(page.locator("[data-remind-say]")).toContainText("التذكير القادم");
    await expect(toggle(page)).toBeChecked();
    expect(sent).toHaveLength(1);
    expect(sent[0]!.lang).toBe("ar");
    expect(sent[0]!.times).toHaveLength(45);
    // The first two reminders and today's Fajr on the page: a quarter of an hour apart, on one day or the next.
    const shown = await page.locator('[data-time="fajr"]').textContent();
    const said = await page.evaluate(
      (list) =>
        list.map((m) =>
          new Intl.DateTimeFormat("ar-EG", { hour: "numeric", minute: "2-digit" }).format((m + 15) * 60_000),
        ),
      sent[0]!.times.slice(0, 1),
    );
    const minutes = (t: string) => {
      const [h, m] = (t.match(/[٠-٩]+/g) ?? []).map((x) =>
        Number(x.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))),
      );
      return (h ?? 0) * 60 + (m ?? 0);
    };
    expect(Math.abs(minutes(said[0]!) - minutes(shown!))).toBeLessThanOrEqual(2);
    // Nothing about the place goes out.
    expect(JSON.stringify(sent[0])).not.toMatch(/30\.0|31\.2|القاهرة/);
  });

  test("stays on, follows another method, and goes off", async ({ page }) => {
    const sent = await browser(page);
    await place(page);
    await page.goto("/ar/prayer");
    await toggle(page).click();
    await expect(toggle(page)).toBeChecked();
    await page.reload();
    await expect(toggle(page)).toBeChecked();
    await expect(page.locator("[data-remind-say]")).toContainText("التذكير القادم");
    await page.waitForTimeout(500);
    expect(sent).toHaveLength(1); // an ordinary visit sends nothing
    await page.locator("details.pr-settings > summary").click();
    await choose(page, "[data-method]", "UmmAlQura");
    await expect.poll(() => sent.length).toBe(2);
    expect(sent[1]!.times[0]).not.toBe(sent[0]!.times[0]);
    await toggle(page).click();
    await expect.poll(() => sent.length).toBe(3);
    expect(sent[2]!.times).toEqual([]);
    await page.reload();
    await expect(toggle(page)).not.toBeChecked();
  });

  test("says why it could not be turned on", async ({ page }) => {
    const sent = await browser(page, "denied");
    await place(page);
    await page.goto("/ar/prayer");
    await toggle(page).click();
    await expect(page.locator("[data-remind-say]")).toContainText("الإشعارات ممنوعة");
    await expect(toggle(page)).not.toBeChecked();
    expect(sent).toHaveLength(0);
  });

  test("a server that does not keep it leaves the switch off", async ({ page }) => {
    await browser(page, "granted", 503);
    await place(page);
    await page.goto("/en/prayer");
    await toggle(page).click();
    await expect(page.locator("[data-remind-say]")).toContainText("could not be turned on");
    await expect(toggle(page)).not.toBeChecked();
  });

  test("a browser that never gets its address says so, and the switch can be pressed again", async ({
    page,
  }) => {
    await page.clock.install();
    const sent = await browser(page);
    await page.addInitScript(() => {
      const target = navigator.serviceWorker;
      const pushManager = { getSubscription: async () => null, subscribe: () => new Promise(() => {}) };
      Object.defineProperty(navigator, "serviceWorker", {
        get: () => ({
          ready: Promise.resolve({ pushManager }),
          register: async () => ({}),
          addEventListener: () => {},
          controller: target?.controller ?? null,
        }),
        configurable: true,
      });
    });
    await place(page);
    await page.goto("/en/prayer");
    const asked = page.waitForResponse("**/push/key");
    await toggle(page).click();
    await asked;
    await expect(toggle(page)).toBeDisabled();
    await page.clock.runFor(46_000);
    await expect(page.locator("[data-remind-say]")).toContainText("could not be turned on");
    await expect(toggle(page)).toBeEnabled();
    await expect(toggle(page)).not.toBeChecked();
    expect(sent).toHaveLength(0);
  });

  test("a guessed city on another clock is not taken for the visitor's", async ({ page }) => {
    const sent = await browser(page);
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone === "Asia/Tokyo" ? "UTC" : "Asia/Tokyo";
    await page.route("**/geo", (r) =>
      r.fulfill({ json: { lat: 35.68, lon: 139.69, city: "Tokyo", country: "JP", timezone: zone } }),
    );
    await page.goto("/ar/prayer");
    await expect(page.locator("[data-place]")).toContainText("Tokyo");
    await toggle(page).click();
    await expect(page.locator("[data-remind-say]")).toContainText("حدّد موقعك");
    await expect(toggle(page)).not.toBeChecked();
    expect(sent).toHaveLength(0);
  });

  test("on an iPhone's browser the switch shows how to put the site on the Home Screen", async ({
    browser: chrome,
  }) => {
    const context = await chrome.newContext({
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      storageState: test.info().project.use.storageState as never,
    });
    const page = await context.newPage();
    await place(page);
    await page.goto(`${test.info().project.use.baseURL}/ar/prayer`);
    await toggle(page).click();
    await expect(page.locator("[data-remind-steps] li")).toHaveCount(2);
    await expect(page.locator("[data-remind-steps]")).toBeVisible();
    await expect(toggle(page)).not.toBeChecked();
    await context.close();
  });
});
